use sqlx::{Row, SqlitePool};

use crate::app::error::AppResult;
use crate::domain::ParseWarning;

/// Warnings de la importación activa para un parcial y tipo de fuente.
pub async fn warnings_for_partial(
    pool: &SqlitePool,
    partial_id: i64,
    kind: &str,
) -> AppResult<Vec<ParseWarning>> {
    let rows = sqlx::query(
        "SELECT w.code, w.message, w.row_index, w.column_index \
         FROM import_warnings w \
         JOIN imports i ON i.id = w.import_id \
         WHERE i.partial_id = ? AND i.kind = ? AND i.active = 1 \
         ORDER BY w.id",
    )
    .bind(partial_id)
    .bind(kind)
    .fetch_all(pool)
    .await?;

    rows.iter()
        .map(|row| {
            Ok(ParseWarning {
                code: row.try_get("code")?,
                message: row.try_get("message")?,
                row: row
                    .try_get::<Option<i64>, _>("row_index")?
                    .map(|value| value as usize),
                column: row
                    .try_get::<Option<i64>, _>("column_index")?
                    .map(|value| value as usize),
            })
        })
        .collect()
}
