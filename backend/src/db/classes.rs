use std::fs;

use sqlx::SqlitePool;

use crate::error::AppResult;

/// Elimina una clase y todos sus datos asociados.
///
/// Los estudiantes se conservan porque pueden pertenecer a otras clases.
pub async fn delete_class(pool: &SqlitePool, class_group_id: i64) -> AppResult<()> {
    let stored_paths: Vec<String> = sqlx::query_scalar(
        "SELECT i.stored_path FROM imports i \
         JOIN partials pa ON pa.id = i.partial_id \
         WHERE pa.class_group_id = ? AND i.stored_path IS NOT NULL",
    )
    .bind(class_group_id)
    .fetch_all(pool)
    .await?;

    sqlx::query("DELETE FROM class_groups WHERE id = ?")
        .bind(class_group_id)
        .execute(pool)
        .await?;

    for path in stored_paths {
        let _ = fs::remove_file(path);
    }

    Ok(())
}
