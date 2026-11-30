use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

use crate::domain::{
    AggregateKind, ClassMetadata, CourseAnalysis, GradeRecord, GradeValue, MaxScoreSource,
    ParsedGradebook, SheetKind, detect_and_parse,
};
use chrono::Utc;
use serde_json::json;
use sha2::{Digest, Sha256};
use sqlx::{Row, SqliteConnection, SqlitePool};

use crate::app::error::{AppError, AppResult};

use super::dto::{
    CommitImportInput, ExistingImportInfo, FileImportPreview, ImportPreview, ImportResult,
    ImportedCourse, PreviewGroup,
};
use crate::db::mapping::state_to_db;
use crate::features::classes::queries::class_detail::load_course;

const MAX_FILE_SIZE: u64 = 20 * 1024 * 1024;

struct SourceFile {
    path: String,
    file_name: String,
    file_hash: String,
    content_hash: String,
    size_bytes: i64,
    parsed: crate::domain::ParsedSheet,
    kind: SheetKind,
    metadata: ClassMetadata,
}

impl SourceFile {
    fn gradebook(&self) -> Option<&ParsedGradebook> {
        self.parsed.gradebook.as_ref()
    }

    fn attendance(&self) -> Option<&crate::domain::ParsedAttendance> {
        self.parsed.attendance.as_ref()
    }

    fn kind_label(&self) -> &'static str {
        match self.kind {
            SheetKind::Grades => "grades",
            SheetKind::Attendance => "attendance",
        }
    }
}

pub async fn preview_import(pool: &SqlitePool, paths: &[String]) -> AppResult<ImportPreview> {
    let mut files = Vec::new();

    for path in paths {
        let source = read_source(path)?;
        let existing_imports = find_existing_imports(pool, &source).await?;

        let (student_count, evaluation_count, session_count) = match source.kind {
            SheetKind::Grades => {
                let gradebook = source
                    .gradebook()
                    .ok_or_else(|| AppError::new("parse_error", "No se pudo leer las notas"))?;
                (gradebook.records.len(), gradebook.evaluations.len(), 0)
            }
            SheetKind::Attendance => {
                let attendance = source
                    .attendance()
                    .ok_or_else(|| AppError::new("parse_error", "No se pudo leer la asistencia"))?;
                (attendance.records.len(), 0, attendance.sessions.len())
            }
        };

        files.push(FileImportPreview {
            path: source.path.clone(),
            file_name: source.file_name.clone(),
            file_hash: source.file_hash.clone(),
            content_hash: source.content_hash.clone(),
            size_bytes: source.size_bytes,
            kind: source.kind_label().to_string(),
            metadata: source.metadata.clone(),
            student_count,
            evaluation_count,
            session_count,
            suggested_partial: suggest_partial(&source),
            existing_imports,
            warnings: source.parsed.warnings.clone(),
        });
    }

    let mut groups: Vec<PreviewGroup> = Vec::new();
    for (index, file) in files.iter().enumerate() {
        let key = file.metadata.variant_key();
        if let Some(group) = groups.iter_mut().find(|group| group.key == key) {
            group.files.push(index);
        } else {
            groups.push(PreviewGroup {
                key,
                metadata: file.metadata.clone(),
                files: vec![index],
            });
        }
    }

    Ok(ImportPreview { files, groups })
}

pub async fn commit_import(
    pool: &SqlitePool,
    app_data_dir: &Path,
    input: CommitImportInput,
) -> AppResult<ImportResult> {
    if input.files.is_empty() {
        return Err(AppError::new(
            "empty_import",
            "No se seleccionaron archivos",
        ));
    }

    let mut classes: BTreeMap<String, ClassImport> = BTreeMap::new();

    for assignment in &input.files {
        if !matches!(assignment.partial_ordinal, 1 | 2) {
            return Err(AppError::new(
                "invalid_partial",
                "El parcial debe ser 1 o 2",
            ));
        }

        let source = read_source(&assignment.path)?;
        let key = source.metadata.variant_key();
        let metadata = source.metadata.clone();

        let class = classes.entry(key).or_insert_with(|| ClassImport {
            metadata: metadata.clone(),
            partials: BTreeMap::new(),
        });
        merge_metadata(&mut class.metadata, &metadata);

        let partial = class
            .partials
            .entry(assignment.partial_ordinal)
            .or_default();

        match source.kind {
            SheetKind::Grades => {
                if partial.grades.is_some() {
                    return Err(AppError::new(
                        "duplicate_kind",
                        format!(
                            "Hay más de una versión de notas para {} / parcial {}. Deja una sola.",
                            source.metadata.course_name.as_deref().unwrap_or("la clase"),
                            assignment.partial_ordinal
                        ),
                    ));
                }
                partial.grades = Some(source);
            }
            SheetKind::Attendance => {
                if partial.attendance.is_some() {
                    return Err(AppError::new(
                        "duplicate_kind",
                        format!(
                            "Hay más de una versión de asistencia para {} / parcial {}. Deja una sola.",
                            source.metadata.course_name.as_deref().unwrap_or("la clase"),
                            assignment.partial_ordinal
                        ),
                    ));
                }
                partial.attendance = Some(source);
            }
        }
    }

    if !input.persist {
        let mut courses = Vec::new();
        for class in classes.values() {
            let partial1 = class.partials.get(&1);
            let partial2 = class.partials.get(&2);

            let course = CourseAnalysis::build(
                partial1
                    .and_then(|partial| partial.grades.as_ref())
                    .and_then(SourceFile::gradebook),
                partial2
                    .and_then(|partial| partial.grades.as_ref())
                    .and_then(SourceFile::gradebook),
                partial1
                    .and_then(|partial| partial.attendance.as_ref())
                    .and_then(SourceFile::attendance),
                partial2
                    .and_then(|partial| partial.attendance.as_ref())
                    .and_then(SourceFile::attendance),
            );

            courses.push(ImportedCourse {
                class_group_id: None,
                metadata: class.metadata.clone(),
                course,
            });
        }

        return Ok(ImportResult {
            persisted: false,
            courses,
        });
    }

    let mut courses = Vec::new();

    for class in classes.values() {
        let class_group_id = persist_class(pool, app_data_dir, class).await?;
        let detail = load_course(pool, class_group_id).await?;
        courses.push(ImportedCourse {
            class_group_id: Some(class_group_id),
            metadata: detail.metadata.clone(),
            course: detail.course,
        });
    }

    Ok(ImportResult {
        persisted: true,
        courses,
    })
}

#[derive(Default)]
struct ClassImport {
    metadata: ClassMetadata,
    partials: BTreeMap<i64, PartialImport>,
}

#[derive(Default)]
struct PartialImport {
    grades: Option<SourceFile>,
    attendance: Option<SourceFile>,
}

async fn persist_class(
    pool: &SqlitePool,
    app_data_dir: &Path,
    class: &ClassImport,
) -> AppResult<i64> {
    let period = required(&class.metadata.period, "periodo")?;
    let course_code = required(&class.metadata.course_code, "código de asignatura")?;
    let course_name = class.metadata.course_name.as_deref().unwrap_or(course_code);
    let group_label = required(&class.metadata.group_label, "grupo")?;
    let now = now_ms();

    let mut tx = pool.begin().await?;

    let period_id = upsert_period(&mut tx, period, now).await?;
    let course_id = upsert_course(&mut tx, course_code, course_name, now).await?;
    let class_group_id = upsert_class_group(
        &mut tx,
        period_id,
        course_id,
        group_label,
        class.metadata.year_label.as_deref(),
        class.metadata.program_label.as_deref(),
        now,
    )
    .await?;

    for (ordinal, partial) in &class.partials {
        let label = format!("Parcial {ordinal}");
        let partial_id = upsert_partial(&mut tx, class_group_id, *ordinal, &label, now).await?;

        if let Some(grades) = &partial.grades {
            persist_grades(
                &mut tx,
                app_data_dir,
                class_group_id,
                partial_id,
                grades,
                now,
            )
            .await?;
        }

        if let Some(attendance) = &partial.attendance {
            persist_attendance(
                &mut tx,
                app_data_dir,
                class_group_id,
                partial_id,
                attendance,
                now,
            )
            .await?;
        }
    }

    tx.commit().await?;
    Ok(class_group_id)
}

async fn persist_grades(
    conn: &mut SqliteConnection,
    app_data_dir: &Path,
    class_group_id: i64,
    partial_id: i64,
    source: &SourceFile,
    now: i64,
) -> AppResult<()> {
    let gradebook = source
        .gradebook()
        .ok_or_else(|| AppError::new("parse_error", "Archivo de notas inválido"))?;

    sqlx::query(
        "DELETE FROM grades WHERE evaluation_id IN \
         (SELECT id FROM evaluations WHERE partial_id = ?)",
    )
    .bind(partial_id)
    .execute(&mut *conn)
    .await?;
    sqlx::query("DELETE FROM evaluations WHERE partial_id = ?")
        .bind(partial_id)
        .execute(&mut *conn)
        .await?;
    sqlx::query("DELETE FROM aggregate_columns WHERE partial_id = ?")
        .bind(partial_id)
        .execute(&mut *conn)
        .await?;

    let mut evaluation_ids = Vec::new();
    for (position, evaluation) in gradebook.evaluations.iter().enumerate() {
        let (id,): (i64,) = sqlx::query_as(
            "INSERT INTO evaluations \
             (partial_id, name, position, max_score, max_score_source, weight_percent) \
             VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
        )
        .bind(partial_id)
        .bind(&evaluation.name)
        .bind(position as i64)
        .bind(evaluation.max_score)
        .bind(max_score_source_to_db(evaluation.max_score_source))
        .bind(evaluation.weight_percent)
        .fetch_one(&mut *conn)
        .await?;
        evaluation_ids.push(id);
    }

    for (position, aggregate) in gradebook.aggregates.iter().enumerate() {
        sqlx::query(
            "INSERT INTO aggregate_columns \
             (partial_id, name, kind, position, weight_percent) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(partial_id)
        .bind(&aggregate.name)
        .bind(aggregate_kind_to_db(aggregate.kind))
        .bind(position as i64)
        .bind(aggregate.weight_percent)
        .execute(&mut *conn)
        .await?;
    }

    for record in &gradebook.records {
        let student_id = upsert_student(
            conn,
            &record.carnet,
            &record.name,
            record.email.as_deref(),
            now,
        )
        .await?;
        let enrollment_id = upsert_enrollment(conn, class_group_id, student_id, now).await?;

        for (position, grade) in record.grades.iter().enumerate() {
            let Some(evaluation_id) = evaluation_ids.get(position) else {
                continue;
            };
            let (status, numeric_value, obtained, total, label) = grade_to_columns(grade);

            sqlx::query(
                "INSERT INTO grades \
                 (enrollment_id, evaluation_id, status, numeric_value, obtained, total, label) \
                 VALUES (?, ?, ?, ?, ?, ?, ?)",
            )
            .bind(enrollment_id)
            .bind(evaluation_id)
            .bind(status)
            .bind(numeric_value)
            .bind(obtained)
            .bind(total)
            .bind(label)
            .execute(&mut *conn)
            .await?;
        }

        let np = gradebook.official_np(record).or_else(|| {
            let computed = gradebook.computed_np(record);
            (computed > 0.0).then_some(computed)
        });
        let acu = aggregate_value(gradebook, record, AggregateKind::Acu);
        let cec = cec_value(gradebook, record);
        let exa = aggregate_value(gradebook, record, AggregateKind::Exa);
        let final_grade = gradebook.official_final(record);

        sqlx::query(
            "INSERT INTO partial_results \
             (enrollment_id, partial_id, acu, cec, exa, np, final_grade) \
             VALUES (?, ?, ?, ?, ?, ?, ?) \
             ON CONFLICT(enrollment_id, partial_id) DO UPDATE SET \
                acu = excluded.acu, cec = excluded.cec, exa = excluded.exa, \
                np = excluded.np, final_grade = excluded.final_grade",
        )
        .bind(enrollment_id)
        .bind(partial_id)
        .bind(acu)
        .bind(cec)
        .bind(exa)
        .bind(np)
        .bind(final_grade)
        .execute(&mut *conn)
        .await?;
    }

    let stored_path = copy_source_file(app_data_dir, source)?;
    insert_import(
        conn,
        source,
        partial_id,
        &stored_path,
        &json!({
            "students": gradebook.records.len(),
            "evaluations": gradebook.evaluations.len(),
            "warnings": gradebook.warnings.len(),
        }),
    )
    .await?;

    Ok(())
}

async fn persist_attendance(
    conn: &mut SqliteConnection,
    app_data_dir: &Path,
    class_group_id: i64,
    partial_id: i64,
    source: &SourceFile,
    now: i64,
) -> AppResult<()> {
    let attendance = source
        .attendance()
        .ok_or_else(|| AppError::new("parse_error", "Archivo de asistencia inválido"))?;

    let mut session_ids = Vec::new();
    for session in &attendance.sessions {
        let session_date = session
            .date
            .clone()
            .unwrap_or_else(|| session.label.clone());

        let (id,): (i64,) = sqlx::query_as(
            "INSERT INTO attendance_sessions \
             (partial_id, session_date, label, position, held) VALUES (?, ?, ?, ?, ?) \
             ON CONFLICT(partial_id, session_date) DO UPDATE SET \
                label = excluded.label, position = excluded.position, held = excluded.held \
             RETURNING id",
        )
        .bind(partial_id)
        .bind(&session_date)
        .bind(&session.label)
        .bind(session.position as i64)
        .bind(session.held)
        .fetch_one(&mut *conn)
        .await?;
        session_ids.push(id);
    }

    for record in &attendance.records {
        let student_id = upsert_student(conn, &record.carnet, &record.name, None, now).await?;
        let enrollment_id = upsert_enrollment(conn, class_group_id, student_id, now).await?;

        for (position, state) in record.states.iter().enumerate() {
            let Some(session_id) = session_ids.get(position) else {
                continue;
            };

            sqlx::query(
                "INSERT INTO attendance_records (enrollment_id, session_id, state) \
                 VALUES (?, ?, ?) \
                 ON CONFLICT(enrollment_id, session_id) DO UPDATE SET state = excluded.state",
            )
            .bind(enrollment_id)
            .bind(session_id)
            .bind(state_to_db(state))
            .execute(&mut *conn)
            .await?;
        }

        sqlx::query(
            "INSERT INTO partial_results (enrollment_id, partial_id, official_attendance_pct) \
             VALUES (?, ?, ?) \
             ON CONFLICT(enrollment_id, partial_id) DO UPDATE SET \
                official_attendance_pct = excluded.official_attendance_pct",
        )
        .bind(enrollment_id)
        .bind(partial_id)
        .bind(record.official_percent)
        .execute(&mut *conn)
        .await?;
    }

    let stored_path = copy_source_file(app_data_dir, source)?;
    insert_import(
        conn,
        source,
        partial_id,
        &stored_path,
        &json!({
            "students": attendance.records.len(),
            "sessions": attendance.sessions.len(),
            "warnings": attendance.warnings.len(),
        }),
    )
    .await?;

    Ok(())
}

async fn insert_import(
    conn: &mut SqliteConnection,
    source: &SourceFile,
    partial_id: i64,
    stored_path: &str,
    summary: &serde_json::Value,
) -> AppResult<()> {
    let period = required(&source.metadata.period, "periodo")?;
    let course_code = required(&source.metadata.course_code, "código de asignatura")?;
    let group_label = required(&source.metadata.group_label, "grupo")?;

    // Una sola versión vigente por parcial y tipo: al reimportar se reemplaza el
    // registro anterior para que el historial refleje el archivo que originó los datos.
    sqlx::query("DELETE FROM imports WHERE partial_id = ? AND kind = ?")
        .bind(partial_id)
        .bind(source.kind_label())
        .execute(&mut *conn)
        .await?;

    sqlx::query(
        "INSERT INTO imports \
         (file_name, file_hash, content_hash, size_bytes, kind, period_code, course_code, group_label, \
          partial_id, imported_at, stored_path, summary_json) \
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&source.file_name)
    .bind(&source.file_hash)
    .bind(&source.content_hash)
    .bind(source.size_bytes)
    .bind(source.kind_label())
    .bind(period)
    .bind(course_code)
    .bind(group_label)
    .bind(partial_id)
    .bind(now_ms())
    .bind(stored_path)
    .bind(serde_json::to_string(summary)?)
    .execute(&mut *conn)
    .await?;

    Ok(())
}

async fn find_existing_imports(
    pool: &SqlitePool,
    source: &SourceFile,
) -> AppResult<Vec<ExistingImportInfo>> {
    let period = source.metadata.period.as_deref().unwrap_or_default();
    let course_code = source.metadata.course_code.as_deref().unwrap_or_default();
    let group_label = source.metadata.group_label.as_deref().unwrap_or_default();

    let rows = sqlx::query(
        "SELECT i.id AS import_id, cg.id AS class_group_id, pa.ordinal, i.kind, \
                i.file_name, i.imported_at, i.file_hash, i.content_hash, i.summary_json \
         FROM imports i \
         JOIN partials pa ON pa.id = i.partial_id \
         JOIN class_groups cg ON cg.id = pa.class_group_id \
         JOIN periods p ON p.id = cg.period_id \
         JOIN courses c ON c.id = cg.course_id \
         WHERE p.code = ? AND c.code = ? AND cg.group_label = ? \
         ORDER BY i.imported_at DESC, i.id DESC",
    )
    .bind(period)
    .bind(course_code)
    .bind(group_label)
    .fetch_all(pool)
    .await?;

    let mut existing = Vec::with_capacity(rows.len());

    for row in rows {
        let kind: String = row.try_get("kind")?;
        let summary_json: Option<String> = row.try_get("summary_json")?;
        let summary = summary_json
            .as_deref()
            .and_then(|raw| serde_json::from_str::<serde_json::Value>(raw).ok())
            .unwrap_or(serde_json::Value::Null);

        let student_count = summary
            .get("students")
            .and_then(serde_json::Value::as_i64)
            .unwrap_or(0);
        let item_count = if kind == "grades" {
            summary
                .get("evaluations")
                .and_then(serde_json::Value::as_i64)
                .unwrap_or(0)
        } else {
            summary
                .get("sessions")
                .and_then(serde_json::Value::as_i64)
                .unwrap_or(0)
        };

        let file_hash: String = row.try_get("file_hash")?;
        let content_hash: Option<String> = row.try_get("content_hash")?;
        let identical = file_hash == source.file_hash
            || content_hash.as_deref() == Some(source.content_hash.as_str());

        existing.push(ExistingImportInfo {
            import_id: row.try_get("import_id")?,
            class_group_id: row.try_get("class_group_id")?,
            partial_ordinal: row.try_get("ordinal")?,
            kind,
            file_name: row.try_get("file_name")?,
            imported_at: row.try_get("imported_at")?,
            student_count,
            item_count,
            identical,
        });
    }

    Ok(existing)
}

/// Huella canónica de los datos parseados. Ignora el formato del Excel y las
/// advertencias para reconocer un reexport con la misma información.
fn compute_content_hash(parsed: &crate::domain::ParsedSheet) -> String {
    let payload = if let Some(gradebook) = &parsed.gradebook {
        json!({
            "kind": "grades",
            "period": &parsed.metadata.period,
            "course_code": &parsed.metadata.course_code,
            "group_label": &parsed.metadata.group_label,
            "evaluations": &gradebook.evaluations,
            "aggregates": &gradebook.aggregates,
            "records": &gradebook.records,
        })
    } else if let Some(attendance) = &parsed.attendance {
        json!({
            "kind": "attendance",
            "period": &parsed.metadata.period,
            "course_code": &parsed.metadata.course_code,
            "group_label": &parsed.metadata.group_label,
            "sessions": &attendance.sessions,
            "records": &attendance.records,
        })
    } else {
        json!({ "kind": "unknown" })
    };

    let mut hasher = Sha256::new();
    hasher.update(serde_json::to_vec(&payload).unwrap_or_default());
    format!("{:x}", hasher.finalize())
}

fn suggest_partial(source: &SourceFile) -> Option<i64> {
    let gradebook = source.gradebook()?;
    if gradebook.aggregate(AggregateKind::Final).is_some() {
        return Some(1);
    }
    if gradebook
        .evaluations
        .iter()
        .any(|evaluation| evaluation.name.to_lowercase().contains("examen"))
    {
        return Some(2);
    }
    None
}

fn read_source(path: &str) -> AppResult<SourceFile> {
    let path_buf = PathBuf::from(path);
    let extension = path_buf
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();

    if !matches!(extension.as_str(), "xls" | "xlsx") {
        return Err(AppError::new(
            "unsupported_file",
            format!("El archivo {path} no es un Excel .xls o .xlsx"),
        ));
    }

    let metadata = fs::metadata(&path_buf)?;
    if metadata.len() > MAX_FILE_SIZE {
        return Err(AppError::new(
            "file_too_large",
            format!("El archivo {path} supera el tamaño máximo permitido"),
        ));
    }

    let bytes = fs::read(&path_buf)?;
    let mut hasher = Sha256::new();
    hasher.update(&bytes);
    let hash = format!("{:x}", hasher.finalize());

    let parsed = detect_and_parse(&bytes)?;
    let content_hash = compute_content_hash(&parsed);

    if parsed.metadata.period.is_none()
        || parsed.metadata.course_code.is_none()
        || parsed.metadata.group_label.is_none()
    {
        return Err(AppError::new(
            "missing_metadata",
            format!(
                "{}: faltan metadatos de periodo, asignatura o grupo",
                path_buf
                    .file_name()
                    .and_then(|name| name.to_str())
                    .unwrap_or(path)
            ),
        ));
    }

    Ok(SourceFile {
        path: path.to_string(),
        file_name: path_buf
            .file_name()
            .and_then(|name| name.to_str())
            .unwrap_or(path)
            .to_string(),
        file_hash: hash,
        content_hash,
        size_bytes: bytes.len() as i64,
        kind: parsed.kind,
        metadata: parsed.metadata.clone(),
        parsed,
    })
}

fn copy_source_file(app_data_dir: &Path, source: &SourceFile) -> AppResult<String> {
    let imports_dir = app_data_dir.join("imports");
    fs::create_dir_all(&imports_dir)?;

    let extension = Path::new(&source.file_name)
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or("xls");
    let destination = imports_dir.join(format!("{}.{}", source.file_hash, extension));

    if !destination.exists() {
        fs::copy(&source.path, &destination)?;
    }

    Ok(destination.to_string_lossy().to_string())
}

fn merge_metadata(target: &mut ClassMetadata, source: &ClassMetadata) {
    if target.period.is_none() {
        target.period = source.period.clone();
    }
    if target.course_code.is_none() {
        target.course_code = source.course_code.clone();
    }
    if target.course_name.is_none() {
        target.course_name = source.course_name.clone();
    }
    if target.group_label.is_none() {
        target.group_label = source.group_label.clone();
    }
    if target.year_label.is_none() {
        target.year_label = source.year_label.clone();
    }
    if target.program_label.is_none() {
        target.program_label = source.program_label.clone();
    }
}

fn required<'a>(value: &'a Option<String>, field: &str) -> AppResult<&'a str> {
    value
        .as_deref()
        .ok_or_else(|| AppError::new("missing_metadata", format!("Falta el {field}")))
}

fn now_ms() -> i64 {
    Utc::now().timestamp_millis()
}

fn max_score_source_to_db(source: MaxScoreSource) -> &'static str {
    match source {
        MaxScoreSource::Fraction => "fraction",
        MaxScoreSource::Weight => "weight",
        MaxScoreSource::Observed => "observed",
        MaxScoreSource::Unknown => "unknown",
    }
}

fn aggregate_kind_to_db(kind: AggregateKind) -> &'static str {
    match kind {
        AggregateKind::Acu => "acu",
        AggregateKind::Cec => "cec",
        AggregateKind::Exa => "exa",
        AggregateKind::Np => "np",
        AggregateKind::Final => "final",
        AggregateKind::Other => "other",
    }
}

fn grade_to_columns(
    grade: &GradeValue,
) -> (
    String,
    Option<f64>,
    Option<f64>,
    Option<f64>,
    Option<String>,
) {
    match grade {
        GradeValue::Numeric(value) => ("numeric".to_string(), Some(*value), None, None, None),
        GradeValue::Fraction { obtained, total } => (
            "fraction".to_string(),
            None,
            Some(*obtained),
            Some(*total),
            None,
        ),
        GradeValue::Withdrawn => ("withdrawn".to_string(), None, None, None, None),
        GradeValue::Absent => ("absent".to_string(), None, None, None, None),
        GradeValue::Label(label) => ("label".to_string(), None, None, None, Some(label.clone())),
    }
}

fn aggregate_value(
    gradebook: &ParsedGradebook,
    record: &GradeRecord,
    kind: AggregateKind,
) -> Option<f64> {
    let index = gradebook.aggregate_index(kind)?;
    record.aggregates.get(index).and_then(GradeValue::raw_score)
}

fn cec_value(gradebook: &ParsedGradebook, record: &GradeRecord) -> Option<f64> {
    let position = gradebook
        .evaluations
        .iter()
        .position(|evaluation| evaluation.name == "Evaluación Docente")?;
    record.grades.get(position).and_then(GradeValue::raw_score)
}

async fn upsert_period(conn: &mut SqliteConnection, code: &str, now: i64) -> AppResult<i64> {
    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO periods (code, created_at) VALUES (?, ?) \
         ON CONFLICT(code) DO UPDATE SET code = excluded.code RETURNING id",
    )
    .bind(code)
    .bind(now)
    .fetch_one(&mut *conn)
    .await?;
    Ok(id)
}

async fn upsert_course(
    conn: &mut SqliteConnection,
    code: &str,
    name: &str,
    now: i64,
) -> AppResult<i64> {
    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO courses (code, name, created_at) VALUES (?, ?, ?) \
         ON CONFLICT(code) DO UPDATE SET name = excluded.name RETURNING id",
    )
    .bind(code)
    .bind(name)
    .bind(now)
    .fetch_one(&mut *conn)
    .await?;
    Ok(id)
}

async fn upsert_class_group(
    conn: &mut SqliteConnection,
    period_id: i64,
    course_id: i64,
    group_label: &str,
    year_label: Option<&str>,
    program_label: Option<&str>,
    now: i64,
) -> AppResult<i64> {
    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO class_groups \
         (period_id, course_id, group_label, year_label, program_label, \
          pinned, archived_at, last_opened_at, open_count, created_at, updated_at) \
         VALUES (?, ?, ?, ?, ?, 0, NULL, NULL, 0, ?, ?) \
         ON CONFLICT(period_id, course_id, group_label) DO UPDATE SET \
            year_label = COALESCE(excluded.year_label, class_groups.year_label), \
            program_label = COALESCE(excluded.program_label, class_groups.program_label), \
            updated_at = excluded.updated_at \
         RETURNING id",
    )
    .bind(period_id)
    .bind(course_id)
    .bind(group_label)
    .bind(year_label)
    .bind(program_label)
    .bind(now)
    .bind(now)
    .fetch_one(&mut *conn)
    .await?;
    Ok(id)
}

async fn upsert_student(
    conn: &mut SqliteConnection,
    carnet: &str,
    name: &str,
    email: Option<&str>,
    now: i64,
) -> AppResult<i64> {
    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO students (carnet, name, email, created_at, updated_at) \
         VALUES (?, ?, ?, ?, ?) \
         ON CONFLICT(carnet) DO UPDATE SET \
            name = excluded.name, \
            email = COALESCE(excluded.email, students.email), \
            updated_at = excluded.updated_at \
         RETURNING id",
    )
    .bind(carnet)
    .bind(name)
    .bind(email)
    .bind(now)
    .bind(now)
    .fetch_one(&mut *conn)
    .await?;
    Ok(id)
}

async fn upsert_enrollment(
    conn: &mut SqliteConnection,
    class_group_id: i64,
    student_id: i64,
    now: i64,
) -> AppResult<i64> {
    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO enrollments (class_group_id, student_id, created_at) VALUES (?, ?, ?) \
         ON CONFLICT(class_group_id, student_id) DO UPDATE SET class_group_id = excluded.class_group_id \
         RETURNING id",
    )
    .bind(class_group_id)
    .bind(student_id)
    .bind(now)
    .fetch_one(&mut *conn)
    .await?;
    Ok(id)
}

async fn upsert_partial(
    conn: &mut SqliteConnection,
    class_group_id: i64,
    ordinal: i64,
    label: &str,
    now: i64,
) -> AppResult<i64> {
    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO partials (class_group_id, ordinal, label, created_at) VALUES (?, ?, ?, ?) \
         ON CONFLICT(class_group_id, ordinal) DO UPDATE SET label = excluded.label RETURNING id",
    )
    .bind(class_group_id)
    .bind(ordinal)
    .bind(label)
    .bind(now)
    .fetch_one(&mut *conn)
    .await?;
    Ok(id)
}
