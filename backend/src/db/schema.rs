use magic_orm::schema::create_all;
use sqlx::{Row, SqlitePool};

use crate::app::error::AppResult;

use super::models::*;

pub async fn initialize(pool: &SqlitePool) -> AppResult<()> {
    // Las tablas y sus índices se declaran en `models.rs`; `create_all` los crea.
    create_all::<_, AppModels>(pool).await?;
    ensure_columns(pool).await?;
    // El índice se crea después de la migración para que las bases existentes
    // ya tengan la columna `content_hash`.
    sqlx::query("CREATE INDEX IF NOT EXISTS ix_imports_content_hash ON imports(content_hash)")
        .execute(pool)
        .await?;
    sqlx::query("PRAGMA user_version = 4").execute(pool).await?;
    Ok(())
}

async fn ensure_columns(pool: &SqlitePool) -> AppResult<()> {
    ensure_columns_for(
        pool,
        "class_groups",
        &[
            ("pinned", "INTEGER NOT NULL DEFAULT 0"),
            ("archived_at", "INTEGER"),
            ("last_opened_at", "INTEGER"),
            ("open_count", "INTEGER NOT NULL DEFAULT 0"),
        ],
    )
    .await?;

    ensure_columns_for(pool, "imports", &[("content_hash", "TEXT")]).await?;

    Ok(())
}

async fn ensure_columns_for(
    pool: &SqlitePool,
    table: &str,
    additions: &[(&str, &str)],
) -> AppResult<()> {
    let rows = sqlx::query(&format!("PRAGMA table_info({table})"))
        .fetch_all(pool)
        .await?;
    let existing: Vec<String> = rows
        .iter()
        .filter_map(|row| row.try_get::<String, _>("name").ok())
        .collect();

    for (name, definition) in additions {
        if !existing.iter().any(|column| column == name) {
            sqlx::query(&format!(
                "ALTER TABLE {table} ADD COLUMN {name} {definition}"
            ))
            .execute(pool)
            .await?;
        }
    }

    Ok(())
}
