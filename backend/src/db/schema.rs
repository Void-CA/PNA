use magic_orm::schema::create_all;
use sqlx::{Row, SqlitePool};

use crate::app::error::AppResult;

use super::models::*;

pub async fn initialize(pool: &SqlitePool) -> AppResult<()> {
    // Las tablas y sus índices se declaran en `models.rs`; `create_all` los crea.
    create_all::<_, AppModels>(pool).await?;
    ensure_columns(pool).await?;
    sqlx::query("PRAGMA user_version = 3").execute(pool).await?;
    Ok(())
}

async fn ensure_columns(pool: &SqlitePool) -> AppResult<()> {
    let rows = sqlx::query("PRAGMA table_info(class_groups)")
        .fetch_all(pool)
        .await?;
    let existing: Vec<String> = rows
        .iter()
        .filter_map(|row| row.try_get::<String, _>("name").ok())
        .collect();

    let additions = [
        ("pinned", "INTEGER NOT NULL DEFAULT 0"),
        ("archived_at", "INTEGER"),
        ("last_opened_at", "INTEGER"),
        ("open_count", "INTEGER NOT NULL DEFAULT 0"),
    ];

    for (name, definition) in additions {
        if !existing.iter().any(|column| column == name) {
            sqlx::query(&format!(
                "ALTER TABLE class_groups ADD COLUMN {name} {definition}"
            ))
            .execute(pool)
            .await?;
        }
    }

    Ok(())
}
