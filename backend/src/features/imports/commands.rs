use tauri::State;

use crate::app::error::AppResult;
use crate::app::state::AppState;

use super::dto::{CommitImportInput, ImportPreview, ImportResult};
use super::service;

#[tauri::command(rename_all = "snake_case")]
pub async fn preview_import(
    state: State<'_, AppState>,
    paths: Vec<String>,
) -> AppResult<ImportPreview> {
    service::preview_import(&state.pool, &paths).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn commit_import(
    state: State<'_, AppState>,
    input: CommitImportInput,
) -> AppResult<ImportResult> {
    service::commit_import(&state.pool, &state.app_data_dir, input).await
}
