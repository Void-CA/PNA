use tauri::State;

use crate::db::dto::{AppInfo, BackupInfo};
use crate::db::{read, restore};
use crate::error::AppResult;
use crate::state::AppState;

#[tauri::command(rename_all = "snake_case")]
pub async fn get_app_info(state: State<'_, AppState>) -> AppResult<AppInfo> {
    read::app_info(&state.pool, &state.app_data_dir).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn save_bytes(path: String, bytes: Vec<u8>) -> AppResult<()> {
    let path = std::path::PathBuf::from(path);
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    std::fs::write(path, bytes)?;
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub async fn backup_database(state: State<'_, AppState>, path: String) -> AppResult<()> {
    let target = std::path::PathBuf::from(path);
    if target.exists() {
        std::fs::remove_file(&target)?;
    }
    if let Some(parent) = target.parent() {
        std::fs::create_dir_all(parent)?;
    }
    sqlx::query("VACUUM INTO ?")
        .bind(target.to_string_lossy().to_string())
        .execute(&state.pool)
        .await?;
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub async fn inspect_backup(path: String) -> AppResult<BackupInfo> {
    restore::inspect_backup(&path).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn stage_restore(state: State<'_, AppState>, path: String) -> AppResult<BackupInfo> {
    restore::stage_restore(&state.app_data_dir, &path).await
}

#[tauri::command]
pub fn restart_app(app: tauri::AppHandle) {
    app.restart();
}
