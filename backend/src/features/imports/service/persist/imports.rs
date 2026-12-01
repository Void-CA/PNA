use sqlx::{Row, SqliteConnection};

use crate::app::error::{AppError, AppResult};
use crate::app::time::now_ms;

use super::super::source::{SourceFile, required};

#[derive(Debug, Clone)]
struct ActiveImport {
    id: i64,
    file_hash: String,
    content_hash: Option<String>,
    source_modified_at: Option<i64>,
}

/// Devuelve la importación activa para una fuente.
///
/// Si el archivo es idéntico a la versión activa, no se modifica nada.
/// Si es anterior y el usuario no confirmó, se rechaza.
/// Si reemplaza, la versión anterior queda en el historial.
pub(super) async fn prepare_import_version(
    conn: &mut SqliteConnection,
    source: &SourceFile,
    partial_id: i64,
    allow_older: bool,
    summary: &serde_json::Value,
    now: i64,
) -> AppResult<Option<i64>> {
    let metadata = source.metadata();
    let period = required(&metadata.period, "periodo")?;
    let course_code = required(&metadata.course_code, "código de asignatura")?;
    let group_label = required(&metadata.group_label, "grupo")?;

    let active = find_active_import(conn, partial_id, source.kind_label()).await?;

    if let Some(active) = &active {
        let identical = active.file_hash == source.file_hash
            || active.content_hash.as_deref() == Some(source.content_hash.as_str());
        if identical {
            // No se crea una versión nueva, pero se reconcilian los hechos con
            // el archivo vigente para eliminar filas obsoletas o manuales.
            sqlx::query(
                "DELETE FROM enrollment_sources WHERE import_id IN \
                 (SELECT id FROM imports WHERE partial_id = ? AND kind = ?)",
            )
            .bind(partial_id)
            .bind(source.kind_label())
            .execute(&mut *conn)
            .await?;
            sqlx::query("DELETE FROM import_warnings WHERE import_id = ?")
                .bind(active.id)
                .execute(&mut *conn)
                .await?;
            insert_warnings(conn, active.id, source).await?;
            return Ok(Some(active.id));
        }
        if !allow_older
            && active
                .source_modified_at
                .zip(source.modified_at)
                .is_some_and(|(current, incoming)| incoming < current)
        {
            return Err(AppError::new(
                "older_version",
                "El archivo es anterior a la versión vigente. Confirma que quieres reemplazarla.",
            ));
        }

        sqlx::query("UPDATE imports SET active = 0, superseded_at = ? WHERE id = ?")
            .bind(now)
            .bind(active.id)
            .execute(&mut *conn)
            .await?;
    }

    // Los vínculos de roster pertenecen solo a la fuente activa. El historial
    // conserva la importación, pero no sus vínculos de presencia.
    sqlx::query(
        "DELETE FROM enrollment_sources WHERE import_id IN \
         (SELECT id FROM imports WHERE partial_id = ? AND kind = ?)",
    )
    .bind(partial_id)
    .bind(source.kind_label())
    .execute(&mut *conn)
    .await?;

    let stored_path = source
        .stored_path
        .as_deref()
        .ok_or_else(|| AppError::new("internal", "El archivo no se preparó para guardarse"))?;

    let import_id: i64 = sqlx::query_scalar(
        "INSERT INTO imports \
         (file_name, file_hash, content_hash, size_bytes, kind, period_code, course_code, \
          group_label, partial_id, imported_at, stored_path, summary_json, active, \
          superseded_at, source_modified_at) \
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NULL, ?) \
         RETURNING id",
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
    .bind(source.modified_at)
    .fetch_one(&mut *conn)
    .await?;

    insert_warnings(conn, import_id, source).await?;

    Ok(Some(import_id))
}

async fn find_active_import(
    conn: &mut SqliteConnection,
    partial_id: i64,
    kind: &str,
) -> AppResult<Option<ActiveImport>> {
    let row = sqlx::query(
        "SELECT id, file_hash, content_hash, source_modified_at \
         FROM imports WHERE partial_id = ? AND kind = ? AND active = 1 LIMIT 1",
    )
    .bind(partial_id)
    .bind(kind)
    .fetch_optional(&mut *conn)
    .await?;

    row.map(|row| {
        Ok(ActiveImport {
            id: row.try_get("id")?,
            file_hash: row.try_get("file_hash")?,
            content_hash: row.try_get("content_hash")?,
            source_modified_at: row.try_get("source_modified_at")?,
        })
    })
    .transpose()
}

async fn insert_warnings(
    conn: &mut SqliteConnection,
    import_id: i64,
    source: &SourceFile,
) -> AppResult<()> {
    for warning in source.warnings() {
        sqlx::query(
            "INSERT INTO import_warnings \
             (import_id, code, message, row_index, column_index) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(import_id)
        .bind(&warning.code)
        .bind(&warning.message)
        .bind(warning.row.map(|value| value as i64))
        .bind(warning.column.map(|value| value as i64))
        .execute(&mut *conn)
        .await?;
    }
    Ok(())
}
