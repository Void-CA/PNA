use sqlx::{Row, SqlitePool};

use crate::app::error::{AppError, AppResult};
use crate::domain::SheetKind;
use crate::features::imports::dto::{
    ExistingImportInfo, FileImportPreview, ImportPreview, PreviewGroup,
};

use super::source::{SourceFile, read_source, suggest_partial};

pub async fn preview_import(pool: &SqlitePool, paths: &[String]) -> AppResult<ImportPreview> {
    let mut files = Vec::new();

    for path in paths {
        let source = read_source(path)?;
        let existing_imports = find_existing_imports(pool, &source).await?;

        let (student_count, evaluation_count, session_count) = match source.kind() {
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
            metadata: source.metadata().clone(),
            student_count,
            evaluation_count,
            session_count,
            suggested_partial: suggest_partial(&source),
            existing_imports,
            warnings: source.warnings().to_vec(),
            source_modified_at: source.modified_at,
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

async fn find_existing_imports(
    pool: &SqlitePool,
    source: &SourceFile,
) -> AppResult<Vec<ExistingImportInfo>> {
    let period = source.metadata().period.as_deref().unwrap_or_default();
    let course_code = source.metadata().course_code.as_deref().unwrap_or_default();
    let group_label = source.metadata().group_label.as_deref().unwrap_or_default();

    let rows = sqlx::query(
        "SELECT i.id AS import_id, cg.id AS class_group_id, pa.ordinal, i.kind, \
                i.file_name, i.imported_at, i.file_hash, i.content_hash, i.summary_json, \
                i.active, i.source_modified_at \
         FROM imports i \
         JOIN partials pa ON pa.id = i.partial_id \
         JOIN class_groups cg ON cg.id = pa.class_group_id \
         JOIN periods p ON p.id = cg.period_id \
         JOIN courses c ON c.id = cg.course_id \
         WHERE p.code = ? AND c.code = ? AND cg.group_label = ? \
         ORDER BY i.active DESC, i.imported_at DESC, i.id DESC",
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
        let active: bool = row.try_get::<i64, _>("active")? != 0;
        let identical = active
            && (file_hash == source.file_hash
                || content_hash.as_deref() == Some(source.content_hash.as_str()));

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
            active,
            source_modified_at: row.try_get("source_modified_at")?,
        });
    }

    Ok(existing)
}
