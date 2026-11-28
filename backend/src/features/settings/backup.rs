use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use chrono::Utc;
use sqlx::SqlitePool;
use sqlx::sqlite::SqliteConnectOptions;

use crate::app::error::{AppError, AppResult};

use super::dto::BackupInfo;

const RESTORE_FILE: &str = "pna.db.restore";

pub async fn backup_database(pool: &SqlitePool, path: &str) -> AppResult<()> {
    let target = PathBuf::from(path);
    if target.exists() {
        fs::remove_file(&target)?;
    }
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)?;
    }
    sqlx::query("VACUUM INTO ?")
        .bind(target.to_string_lossy().to_string())
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn inspect_backup(path: &str) -> AppResult<BackupInfo> {
    let path = PathBuf::from(path);
    if !path.exists() {
        return Err(AppError::new(
            "invalid_backup",
            "El archivo seleccionado no existe.",
        ));
    }

    let options = SqliteConnectOptions::new().filename(&path).read_only(true);
    let pool = SqlitePool::connect_with(options).await.map_err(|_| {
        AppError::new(
            "invalid_backup",
            "El archivo no parece una copia de seguridad válida de PNA.",
        )
    })?;

    let tables: Vec<String> =
        sqlx::query_scalar("SELECT name FROM sqlite_master WHERE type = 'table'")
            .fetch_all(&pool)
            .await
            .map_err(|_| {
                AppError::new(
                    "invalid_backup",
                    "El archivo no parece una copia de seguridad válida de PNA.",
                )
            })?;

    for required in ["class_groups", "students", "partials", "enrollments"] {
        if !tables.iter().any(|table| table == required) {
            pool.close().await;
            return Err(AppError::new(
                "invalid_backup",
                "El archivo no parece una copia de seguridad válida de PNA.",
            ));
        }
    }

    let class_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM class_groups")
        .fetch_one(&pool)
        .await
        .unwrap_or(0);
    let student_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM students")
        .fetch_one(&pool)
        .await
        .unwrap_or(0);
    let partial_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM partials")
        .fetch_one(&pool)
        .await
        .unwrap_or(0);
    let schema_version: i64 = sqlx::query_scalar("PRAGMA user_version")
        .fetch_one(&pool)
        .await
        .unwrap_or(0);

    pool.close().await;

    let modified_at = fs::metadata(&path)
        .and_then(|metadata| metadata.modified())
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map(|duration| duration.as_millis() as i64);

    Ok(BackupInfo {
        class_count,
        student_count,
        partial_count,
        schema_version,
        modified_at,
    })
}

pub async fn stage_restore(app_data_dir: &Path, path: &str) -> AppResult<BackupInfo> {
    let info = inspect_backup(path).await?;
    let pending = app_data_dir.join(RESTORE_FILE);
    fs::create_dir_all(app_data_dir)?;
    if pending.exists() {
        let _ = fs::remove_file(&pending);
    }
    fs::copy(path, &pending)?;
    Ok(info)
}

/// Reemplaza la base principal por una restauración pendiente.
///
/// Se llama antes de abrir el pool. Si el archivo pendiente no es válido, se
/// aparta para no impedir el arranque de la aplicación.
pub async fn apply_pending_restore(app_data_dir: &Path) -> AppResult<bool> {
    let pending = app_data_dir.join(RESTORE_FILE);
    if !pending.exists() {
        return Ok(false);
    }

    if let Err(error) = inspect_backup(pending.to_string_lossy().as_ref()).await {
        let invalid =
            app_data_dir.join(format!("{RESTORE_FILE}.invalid-{}", Utc::now().timestamp()));
        let _ = fs::rename(&pending, invalid);
        eprintln!("Restauración pendiente inválida: {error}");
        return Ok(false);
    }

    let database = app_data_dir.join("pna.db");
    if database.exists() {
        let backup = app_data_dir.join(format!("pna.db.bak-{}", Utc::now().timestamp()));
        fs::rename(&database, backup)?;
    }

    for suffix in ["-wal", "-shm"] {
        let _ = fs::remove_file(app_data_dir.join(format!("pna.db{suffix}")));
    }

    fs::rename(&pending, &database)?;
    Ok(true)
}
