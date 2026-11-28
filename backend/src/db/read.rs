use std::collections::HashMap;

use pna_core::{
    AggregateColumn, AggregateKind, AttendanceRecord, AttendanceSession, AttendanceState,
    ClassMetadata, CourseAnalysis, EvaluationColumn, GradeRecord, GradeValue, MaxScoreSource,
    ParseWarning, ParsedAttendance, ParsedGradebook,
};
use sqlx::{Row, SqlitePool};

use crate::error::{AppError, AppResult};

use super::dto::{AppInfo, ClassDetail, ClassListItem, ImportInfo, PartialInfo};

pub async fn metadata_for_class_group(
    pool: &SqlitePool,
    class_group_id: i64,
) -> AppResult<ClassMetadata> {
    let row = sqlx::query(
        "SELECT p.code AS period, c.code AS course_code, c.name AS course_name, \
                cg.group_label, cg.year_label, cg.program_label \
         FROM class_groups cg \
         JOIN periods p ON p.id = cg.period_id \
         JOIN courses c ON c.id = cg.course_id \
         WHERE cg.id = ?",
    )
    .bind(class_group_id)
    .fetch_optional(pool)
    .await?
    .ok_or_else(|| AppError::new("not_found", "La clase no existe"))?;

    Ok(ClassMetadata {
        period: row.try_get("period")?,
        course_code: row.try_get("course_code")?,
        course_name: row.try_get("course_name")?,
        group_label: row.try_get("group_label")?,
        year_label: row.try_get("year_label")?,
        program_label: row.try_get("program_label")?,
        description_lines: Vec::new(),
    })
}

pub async fn load_gradebook(
    pool: &SqlitePool,
    partial_id: i64,
) -> AppResult<Option<ParsedGradebook>> {
    let evaluation_rows = sqlx::query(
        "SELECT id, name, position, max_score, max_score_source, weight_percent \
         FROM evaluations WHERE partial_id = ? ORDER BY position",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    if evaluation_rows.is_empty() {
        return Ok(None);
    }

    let metadata = metadata_for_partial(pool, partial_id).await?;
    let evaluations = evaluation_rows
        .iter()
        .map(|row| {
            let source: String = row.try_get("max_score_source")?;
            Ok(EvaluationColumn {
                index: row.try_get::<i64, _>("position")? as usize,
                name: row.try_get("name")?,
                max_score: row.try_get("max_score")?,
                max_score_source: parse_max_score_source(&source),
                weight_percent: row.try_get("weight_percent")?,
            })
        })
        .collect::<AppResult<Vec<_>>>()?;

    let aggregate_rows = sqlx::query(
        "SELECT name, kind, position, weight_percent \
         FROM aggregate_columns WHERE partial_id = ? ORDER BY position",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    let aggregates = aggregate_rows
        .iter()
        .map(|row| {
            let kind: String = row.try_get("kind")?;
            Ok(AggregateColumn {
                name: row.try_get("name")?,
                index: row.try_get::<i64, _>("position")? as usize,
                kind: parse_aggregate_kind(&kind),
                weight_percent: row.try_get("weight_percent")?,
            })
        })
        .collect::<AppResult<Vec<_>>>()?;

    let enrollments = load_enrollments(pool, partial_id).await?;

    let grade_rows = sqlx::query(
        "SELECT g.enrollment_id, g.evaluation_id, g.status, g.numeric_value, g.obtained, \
                g.total, g.label \
         FROM grades g \
         JOIN evaluations ev ON ev.id = g.evaluation_id \
         WHERE ev.partial_id = ?",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    let mut grades: HashMap<(i64, i64), GradeValue> = HashMap::new();
    for row in grade_rows {
        let enrollment_id: i64 = row.try_get("enrollment_id")?;
        let evaluation_id: i64 = row.try_get("evaluation_id")?;
        grades.insert((enrollment_id, evaluation_id), grade_from_row(&row)?);
    }

    let result_rows = sqlx::query(
        "SELECT enrollment_id, acu, cec, exa, np, final_grade \
         FROM partial_results WHERE partial_id = ?",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    let mut results: HashMap<i64, StoredPartialResult> = HashMap::new();
    for row in result_rows {
        results.insert(
            row.try_get("enrollment_id")?,
            StoredPartialResult {
                acu: row.try_get("acu")?,
                cec: row.try_get("cec")?,
                exa: row.try_get("exa")?,
                np: row.try_get("np")?,
                final_grade: row.try_get("final_grade")?,
            },
        );
    }

    let records = enrollments
        .iter()
        .map(|enrollment| {
            let grade_values = evaluation_rows
                .iter()
                .map(|row| {
                    let evaluation_id: i64 = row.try_get("id").unwrap_or_default();
                    grades
                        .get(&(enrollment.enrollment_id, evaluation_id))
                        .cloned()
                        .unwrap_or(GradeValue::Absent)
                })
                .collect::<Vec<_>>();

            let result = results.get(&enrollment.enrollment_id);
            let aggregate_values = aggregates
                .iter()
                .map(|aggregate| match aggregate.kind {
                    AggregateKind::Acu => result.and_then(|value| value.acu),
                    AggregateKind::Cec => result.and_then(|value| value.cec),
                    AggregateKind::Exa => result.and_then(|value| value.exa),
                    AggregateKind::Np => result.and_then(|value| value.np),
                    AggregateKind::Final => result.and_then(|value| value.final_grade),
                    AggregateKind::Other => None,
                })
                .map(|value| value.map(GradeValue::Numeric).unwrap_or(GradeValue::Absent))
                .collect::<Vec<_>>();

            GradeRecord {
                carnet: enrollment.carnet.clone(),
                name: enrollment.name.clone(),
                email: enrollment.email.clone(),
                program: metadata.program_label.clone(),
                grades: grade_values,
                aggregates: aggregate_values,
            }
        })
        .collect::<Vec<_>>();

    Ok(Some(ParsedGradebook {
        metadata,
        evaluations,
        aggregates,
        records,
        warnings: Vec::<ParseWarning>::new(),
    }))
}

pub async fn load_attendance(
    pool: &SqlitePool,
    partial_id: i64,
) -> AppResult<Option<ParsedAttendance>> {
    let session_rows = sqlx::query(
        "SELECT id, session_date, label, position, held \
         FROM attendance_sessions WHERE partial_id = ? ORDER BY position",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    if session_rows.is_empty() {
        return Ok(None);
    }

    let metadata = metadata_for_partial(pool, partial_id).await?;
    let sessions = session_rows
        .iter()
        .map(|row| {
            let date: String = row.try_get("session_date")?;
            Ok(AttendanceSession {
                date: if looks_like_iso_date(&date) {
                    Some(date)
                } else {
                    None
                },
                label: row.try_get("label")?,
                position: row.try_get::<i64, _>("position")? as usize,
                held: row.try_get::<i64, _>("held")? != 0,
            })
        })
        .collect::<AppResult<Vec<_>>>()?;

    let enrollments = load_enrollments(pool, partial_id).await?;

    let record_rows = sqlx::query(
        "SELECT ar.enrollment_id, s.position, ar.state \
         FROM attendance_records ar \
         JOIN attendance_sessions s ON s.id = ar.session_id \
         WHERE s.partial_id = ?",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    let mut states: HashMap<(i64, i64), AttendanceState> = HashMap::new();
    for row in record_rows {
        let enrollment_id: i64 = row.try_get("enrollment_id")?;
        let position: i64 = row.try_get("position")?;
        let state: String = row.try_get("state")?;
        states.insert((enrollment_id, position), state_from_db(&state));
    }

    let percent_rows = sqlx::query(
        "SELECT enrollment_id, official_attendance_pct \
         FROM partial_results WHERE partial_id = ?",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    let mut official_percent: HashMap<i64, Option<f64>> = HashMap::new();
    for row in percent_rows {
        official_percent.insert(
            row.try_get("enrollment_id")?,
            row.try_get("official_attendance_pct")?,
        );
    }

    let records = enrollments
        .iter()
        .map(|enrollment| {
            let values = (0..sessions.len())
                .map(|position| {
                    states
                        .get(&(enrollment.enrollment_id, position as i64))
                        .cloned()
                        .unwrap_or(AttendanceState::NotRecorded)
                })
                .collect::<Vec<_>>();

            AttendanceRecord {
                carnet: enrollment.carnet.clone(),
                name: enrollment.name.clone(),
                program: metadata.program_label.clone(),
                states: values,
                official_percent: official_percent
                    .get(&enrollment.enrollment_id)
                    .copied()
                    .flatten(),
            }
        })
        .collect::<Vec<_>>();

    Ok(Some(ParsedAttendance {
        metadata,
        sessions,
        records,
        warnings: Vec::new(),
    }))
}

pub async fn load_course(pool: &SqlitePool, class_group_id: i64) -> AppResult<ClassDetail> {
    let metadata = metadata_for_class_group(pool, class_group_id).await?;
    let partials = load_partials(pool, class_group_id).await?;
    let imports = load_imports(pool, class_group_id).await?;
    let lifecycle =
        sqlx::query("SELECT pinned, archived_at, last_opened_at FROM class_groups WHERE id = ?")
            .bind(class_group_id)
            .fetch_optional(pool)
            .await?
            .ok_or_else(|| AppError::new("not_found", "La clase no existe"))?;

    let mut partial1 = None;
    let mut partial2 = None;
    let mut attendance1 = None;
    let mut attendance2 = None;

    for partial in &partials {
        let gradebook = load_gradebook(pool, partial.id).await?;
        let attendance = load_attendance(pool, partial.id).await?;

        match partial.ordinal {
            1 => {
                partial1 = gradebook;
                attendance1 = attendance;
            }
            2 => {
                partial2 = gradebook;
                attendance2 = attendance;
            }
            _ => {}
        }
    }

    let course = CourseAnalysis::build(
        partial1.as_ref(),
        partial2.as_ref(),
        attendance1.as_ref(),
        attendance2.as_ref(),
    );

    Ok(ClassDetail {
        class_group_id,
        metadata,
        partials,
        imports,
        course,
        pinned: lifecycle.try_get::<i64, _>("pinned")? != 0,
        archived: lifecycle
            .try_get::<Option<i64>, _>("archived_at")?
            .is_some(),
        last_opened_at: lifecycle.try_get("last_opened_at")?,
    })
}

pub async fn load_class_list(pool: &SqlitePool, scope: &str) -> AppResult<Vec<ClassListItem>> {
    let filter = match scope {
        "archived" => "cg.archived_at IS NOT NULL",
        "all" => "1 = 1",
        _ => "cg.archived_at IS NULL",
    };
    let order = if scope == "archived" {
        "cg.archived_at DESC, c.name ASC"
    } else {
        "cg.pinned DESC, COALESCE(cg.last_opened_at, last_import_at, 0) DESC, c.name ASC"
    };

    let sql = format!(
        "SELECT cg.id, p.code AS period, c.code AS course_code, c.name AS course_name, \
                cg.group_label, cg.year_label, cg.program_label, cg.pinned, cg.archived_at, \
                cg.last_opened_at, cg.open_count, \
                (SELECT COUNT(*) FROM enrollments e WHERE e.class_group_id = cg.id) AS student_count, \
                (SELECT COUNT(*) FROM partials pa WHERE pa.class_group_id = cg.id) AS partial_count, \
                (SELECT MAX(i.imported_at) FROM imports i \
                 JOIN partials pa ON pa.id = i.partial_id \
                 WHERE pa.class_group_id = cg.id) AS last_import_at \
         FROM class_groups cg \
         JOIN periods p ON p.id = cg.period_id \
         JOIN courses c ON c.id = cg.course_id \
         WHERE {filter} \
         ORDER BY {order}"
    );

    let rows = sqlx::query(&sql).fetch_all(pool).await?;
    let mut items = Vec::new();

    for row in rows {
        let class_group_id: i64 = row.try_get("id")?;

        let average_final: Option<f64> = sqlx::query_scalar(
            "SELECT AVG(final) FROM ( \
                SELECT e.id, AVG(pr.np) AS final \
                FROM enrollments e \
                JOIN partial_results pr ON pr.enrollment_id = e.id \
                WHERE e.class_group_id = ? AND pr.np IS NOT NULL \
                GROUP BY e.id \
             )",
        )
        .bind(class_group_id)
        .fetch_one(pool)
        .await?;

        let approved_count: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM ( \
                SELECT e.id \
                FROM enrollments e \
                JOIN partial_results pr ON pr.enrollment_id = e.id \
                WHERE e.class_group_id = ? AND pr.np IS NOT NULL \
                GROUP BY e.id \
                HAVING AVG(pr.np) >= 70 \
             )",
        )
        .bind(class_group_id)
        .fetch_one(pool)
        .await?;

        let attendance_pct: Option<f64> = sqlx::query_scalar(
            "SELECT SUM(CASE WHEN ar.state = 'present' THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(*), 0) \
             FROM attendance_records ar \
             JOIN enrollments e ON e.id = ar.enrollment_id \
             WHERE e.class_group_id = ? AND ar.state IN ('present', 'absent', 'justified')",
        )
        .bind(class_group_id)
        .fetch_one(pool)
        .await?;

        let archived_at: Option<i64> = row.try_get("archived_at")?;

        items.push(ClassListItem {
            class_group_id,
            period: row.try_get("period")?,
            course_code: row.try_get("course_code")?,
            course_name: row.try_get("course_name")?,
            group_label: row.try_get("group_label")?,
            year_label: row.try_get("year_label")?,
            program_label: row.try_get("program_label")?,
            student_count: row.try_get("student_count")?,
            partial_count: row.try_get("partial_count")?,
            average_final,
            approved_count,
            attendance_pct,
            last_import_at: row.try_get("last_import_at")?,
            last_opened_at: row.try_get("last_opened_at")?,
            pinned: row.try_get::<i64, _>("pinned")? != 0,
            archived: archived_at.is_some(),
            archived_at,
            open_count: row.try_get("open_count")?,
        });
    }

    Ok(items)
}

pub async fn load_partials(pool: &SqlitePool, class_group_id: i64) -> AppResult<Vec<PartialInfo>> {
    let rows = sqlx::query(
        "SELECT pa.id, pa.ordinal, pa.label, \
                (SELECT COUNT(*) FROM evaluations ev WHERE ev.partial_id = pa.id) AS evaluation_count, \
                (SELECT COUNT(*) FROM attendance_sessions s WHERE s.partial_id = pa.id) AS session_count, \
                (SELECT COUNT(*) FROM imports i WHERE i.partial_id = pa.id) AS import_count, \
                (SELECT MAX(i.imported_at) FROM imports i WHERE i.partial_id = pa.id) AS last_import_at \
         FROM partials pa \
         WHERE pa.class_group_id = ? ORDER BY pa.ordinal",
    )
    .bind(class_group_id)
    .fetch_all(pool)
    .await?;

    rows.iter()
        .map(|row| {
            let evaluation_count: i64 = row.try_get("evaluation_count")?;
            let session_count: i64 = row.try_get("session_count")?;
            Ok(PartialInfo {
                id: row.try_get("id")?,
                ordinal: row.try_get("ordinal")?,
                label: row.try_get("label")?,
                has_grades: evaluation_count > 0,
                has_attendance: session_count > 0,
                import_count: row.try_get("import_count")?,
                last_import_at: row.try_get("last_import_at")?,
            })
        })
        .collect()
}

pub async fn load_imports(pool: &SqlitePool, class_group_id: i64) -> AppResult<Vec<ImportInfo>> {
    let rows = sqlx::query(
        "SELECT i.id, i.file_name, i.kind, i.imported_at, i.stored_path \
         FROM imports i \
         JOIN partials pa ON pa.id = i.partial_id \
         WHERE pa.class_group_id = ? \
         ORDER BY i.imported_at DESC, i.id DESC",
    )
    .bind(class_group_id)
    .fetch_all(pool)
    .await?;

    rows.iter()
        .map(|row| {
            Ok(ImportInfo {
                id: row.try_get("id")?,
                file_name: row.try_get("file_name")?,
                kind: row.try_get("kind")?,
                imported_at: row.try_get("imported_at")?,
                stored_path: row.try_get("stored_path")?,
            })
        })
        .collect()
}

pub async fn app_info(pool: &SqlitePool, data_dir: &std::path::Path) -> AppResult<AppInfo> {
    let class_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM class_groups")
        .fetch_one(pool)
        .await?;
    let student_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM students")
        .fetch_one(pool)
        .await?;
    let schema_version: i64 = sqlx::query_scalar("PRAGMA user_version")
        .fetch_one(pool)
        .await?;

    Ok(AppInfo {
        version: env!("CARGO_PKG_VERSION").to_string(),
        database_path: data_dir.join("pna.db").to_string_lossy().to_string(),
        data_dir: data_dir.to_string_lossy().to_string(),
        class_count,
        student_count,
        schema_version,
    })
}

pub(crate) async fn metadata_for_partial(
    pool: &SqlitePool,
    partial_id: i64,
) -> AppResult<ClassMetadata> {
    let row = sqlx::query(
        "SELECT p.code AS period, c.code AS course_code, c.name AS course_name, \
                cg.group_label, cg.year_label, cg.program_label \
         FROM partials pa \
         JOIN class_groups cg ON cg.id = pa.class_group_id \
         JOIN periods p ON p.id = cg.period_id \
         JOIN courses c ON c.id = cg.course_id \
         WHERE pa.id = ?",
    )
    .bind(partial_id)
    .fetch_optional(pool)
    .await?
    .ok_or_else(|| AppError::new("not_found", "El parcial no existe"))?;

    Ok(ClassMetadata {
        period: row.try_get("period")?,
        course_code: row.try_get("course_code")?,
        course_name: row.try_get("course_name")?,
        group_label: row.try_get("group_label")?,
        year_label: row.try_get("year_label")?,
        program_label: row.try_get("program_label")?,
        description_lines: Vec::new(),
    })
}

#[derive(Debug, Clone)]
struct EnrollmentRow {
    enrollment_id: i64,
    carnet: String,
    name: String,
    email: Option<String>,
}

async fn load_enrollments(pool: &SqlitePool, partial_id: i64) -> AppResult<Vec<EnrollmentRow>> {
    let rows = sqlx::query(
        "SELECT e.id AS enrollment_id, s.carnet, s.name, s.email \
         FROM enrollments e \
         JOIN students s ON s.id = e.student_id \
         WHERE e.class_group_id = (SELECT class_group_id FROM partials WHERE id = ?) \
         ORDER BY s.name",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    rows.iter()
        .map(|row| {
            Ok(EnrollmentRow {
                enrollment_id: row.try_get("enrollment_id")?,
                carnet: row.try_get("carnet")?,
                name: row.try_get("name")?,
                email: row.try_get("email")?,
            })
        })
        .collect()
}

#[derive(Debug, Clone, Default)]
struct StoredPartialResult {
    acu: Option<f64>,
    cec: Option<f64>,
    exa: Option<f64>,
    np: Option<f64>,
    final_grade: Option<f64>,
}

fn grade_from_row(row: &sqlx::sqlite::SqliteRow) -> AppResult<GradeValue> {
    let status: String = row.try_get("status")?;
    Ok(match status.as_str() {
        "numeric" => GradeValue::Numeric(
            row.try_get::<Option<f64>, _>("numeric_value")?
                .unwrap_or(0.0),
        ),
        "fraction" => GradeValue::Fraction {
            obtained: row.try_get::<Option<f64>, _>("obtained")?.unwrap_or(0.0),
            total: row.try_get::<Option<f64>, _>("total")?.unwrap_or(0.0),
        },
        "withdrawn" => GradeValue::Withdrawn,
        "label" => GradeValue::Label(
            row.try_get::<Option<String>, _>("label")?
                .unwrap_or_default(),
        ),
        _ => GradeValue::Absent,
    })
}

pub fn state_to_db(state: &AttendanceState) -> &str {
    match state {
        AttendanceState::Present => "present",
        AttendanceState::Absent => "absent",
        AttendanceState::Justified => "justified",
        AttendanceState::NotRecorded => "not_recorded",
        AttendanceState::Other(value) => value,
    }
}

pub(crate) fn state_from_db(value: &str) -> AttendanceState {
    match value {
        "present" => AttendanceState::Present,
        "absent" => AttendanceState::Absent,
        "justified" => AttendanceState::Justified,
        "not_recorded" => AttendanceState::NotRecorded,
        other => AttendanceState::Other(other.to_string()),
    }
}

fn parse_max_score_source(value: &str) -> MaxScoreSource {
    match value {
        "fraction" => MaxScoreSource::Fraction,
        "weight" => MaxScoreSource::Weight,
        "observed" => MaxScoreSource::Observed,
        _ => MaxScoreSource::Unknown,
    }
}

fn parse_aggregate_kind(value: &str) -> AggregateKind {
    match value {
        "acu" => AggregateKind::Acu,
        "cec" => AggregateKind::Cec,
        "exa" => AggregateKind::Exa,
        "np" => AggregateKind::Np,
        "final" => AggregateKind::Final,
        _ => AggregateKind::Other,
    }
}

fn looks_like_iso_date(value: &str) -> bool {
    value.len() == 10
        && value.as_bytes().get(4) == Some(&b'-')
        && value.as_bytes().get(7) == Some(&b'-')
}
