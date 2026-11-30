use sqlx::SqliteConnection;

use crate::app::error::AppResult;
use crate::app::time::now_ms;

use super::super::source::{SourceFile, required};

pub(super) async fn insert_import(
    conn: &mut SqliteConnection,
    source: &SourceFile,
    partial_id: i64,
    stored_path: &str,
    summary: &serde_json::Value,
) -> AppResult<()> {
    let metadata = source.metadata();
    let period = required(&metadata.period, "periodo")?;
    let course_code = required(&metadata.course_code, "código de asignatura")?;
    let group_label = required(&metadata.group_label, "grupo")?;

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
