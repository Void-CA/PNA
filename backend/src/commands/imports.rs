use tauri::State;

use crate::db::dto::{ImportPreview, ImportResult};
use crate::db::import;
use crate::error::AppResult;
use crate::state::AppState;

#[tauri::command(rename_all = "snake_case")]
pub async fn preview_import(
    state: State<'_, AppState>,
    paths: Vec<String>,
) -> AppResult<ImportPreview> {
    import::preview_import(&state.pool, &paths).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn commit_import(
    state: State<'_, AppState>,
    input: crate::db::dto::CommitImportInput,
) -> AppResult<ImportResult> {
    import::commit_import(&state.pool, &state.app_data_dir, input).await
}
