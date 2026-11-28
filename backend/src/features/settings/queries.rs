use sqlx::SqlitePool;

use crate::app::error::AppResult;

use super::dto::AppInfo;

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
