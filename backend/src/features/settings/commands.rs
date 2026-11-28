use tauri::State;

use crate::app::error::AppResult;
use crate::app::state::AppState;

use super::backup;
use super::dto::{AppInfo, BackupInfo};
use super::queries;

#[tauri::command(rename_all = "snake_case")]
pub async fn get_app_info(state: State<'_, AppState>) -> AppResult<AppInfo> {
    queries::app_info(&state.pool, &state.app_data_dir).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn backup_database(state: State<'_, AppState>, path: String) -> AppResult<()> {
    backup::backup_database(&state.pool, &path).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn inspect_backup(path: String) -> AppResult<BackupInfo> {
    backup::inspect_backup(&path).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn stage_restore(state: State<'_, AppState>, path: String) -> AppResult<BackupInfo> {
    backup::stage_restore(&state.app_data_dir, &path).await
}
