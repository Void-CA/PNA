use std::fs;

use sqlx::SqlitePool;

use crate::app::error::{AppError, AppResult};
use crate::app::time::now_ms;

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

    sqlx::query(
        "DELETE FROM import_warnings WHERE import_id IN ( \
            SELECT i.id FROM imports i \
            JOIN partials pa ON pa.id = i.partial_id \
            WHERE pa.class_group_id = ? \
         )",
    )
    .bind(class_group_id)
    .execute(pool)
    .await?;

    sqlx::query(
        "DELETE FROM enrollment_sources WHERE import_id IN ( \
            SELECT i.id FROM imports i \
            JOIN partials pa ON pa.id = i.partial_id \
            WHERE pa.class_group_id = ? \
         ) OR enrollment_id IN ( \
            SELECT e.id FROM enrollments e WHERE e.class_group_id = ? \
         )",
    )
    .bind(class_group_id)
    .bind(class_group_id)
    .execute(pool)
    .await?;

    sqlx::query("DELETE FROM class_groups WHERE id = ?")
        .bind(class_group_id)
        .execute(pool)
        .await?;

    for path in stored_paths {
        // El almacenamiento es content-addressed: dos clases pueden compartir
        // el mismo archivo. Solo se borra si ninguna importación lo referencia.
        let references: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM imports WHERE stored_path = ?")
                .bind(&path)
                .fetch_one(pool)
                .await?;
        if references == 0 {
            let _ = fs::remove_file(path);
        }
    }

    Ok(())
}

pub async fn set_pinned(pool: &SqlitePool, class_group_id: i64, pinned: bool) -> AppResult<()> {
    let result = sqlx::query("UPDATE class_groups SET pinned = ?, updated_at = ? WHERE id = ?")
        .bind(pinned)
        .bind(now_ms())
        .bind(class_group_id)
        .execute(pool)
        .await?;

    ensure_found(result.rows_affected())
}

pub async fn set_archived(pool: &SqlitePool, class_group_id: i64, archived: bool) -> AppResult<()> {
    let now = now_ms();
    let result = if archived {
        sqlx::query(
            "UPDATE class_groups SET archived_at = ?, pinned = 0, updated_at = ? WHERE id = ?",
        )
        .bind(now)
        .bind(now)
        .bind(class_group_id)
        .execute(pool)
        .await?
    } else {
        sqlx::query(
            "UPDATE class_groups SET archived_at = NULL, last_opened_at = ?, updated_at = ? WHERE id = ?",
        )
        .bind(now)
        .bind(now)
        .bind(class_group_id)
        .execute(pool)
        .await?
    };

    ensure_found(result.rows_affected())
}

pub async fn touch(pool: &SqlitePool, class_group_id: i64) -> AppResult<()> {
    let result = sqlx::query(
        "UPDATE class_groups SET last_opened_at = ?, open_count = open_count + 1 WHERE id = ?",
    )
    .bind(now_ms())
    .bind(class_group_id)
    .execute(pool)
    .await?;

    ensure_found(result.rows_affected())
}

fn ensure_found(rows_affected: u64) -> AppResult<()> {
    if rows_affected == 0 {
        return Err(AppError::new("not_found", "La clase no existe"));
    }
    Ok(())
}
