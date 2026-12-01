use sqlx::{Row, SqlitePool};

use crate::app::error::AppResult;
use crate::features::classes::dto::ImportInfo;

pub async fn load_imports(pool: &SqlitePool, class_group_id: i64) -> AppResult<Vec<ImportInfo>> {
    let rows = sqlx::query(
        "SELECT i.id, i.file_name, i.kind, i.imported_at, i.stored_path, i.active \
         FROM imports i \
         JOIN partials pa ON pa.id = i.partial_id \
         WHERE pa.class_group_id = ? \
         ORDER BY i.active DESC, i.imported_at DESC, i.id DESC",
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
                active: row.try_get::<i64, _>("active")? != 0,
            })
        })
        .collect()
}
