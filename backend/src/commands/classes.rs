use tauri::State;

use crate::db::classes;
use crate::db::dto::{ClassDetail, ClassListItem};
use crate::db::read;
use crate::error::AppResult;
use crate::state::AppState;

#[tauri::command(rename_all = "snake_case")]
pub async fn list_classes(
    state: State<'_, AppState>,
    scope: Option<String>,
) -> AppResult<Vec<ClassListItem>> {
    read::load_class_list(&state.pool, scope.as_deref().unwrap_or("active")).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn set_class_pinned(
    state: State<'_, AppState>,
    class_group_id: i64,
    pinned: bool,
) -> AppResult<()> {
    classes::set_pinned(&state.pool, class_group_id, pinned).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn set_class_archived(
    state: State<'_, AppState>,
    class_group_id: i64,
    archived: bool,
) -> AppResult<()> {
    classes::set_archived(&state.pool, class_group_id, archived).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn touch_class(state: State<'_, AppState>, class_group_id: i64) -> AppResult<()> {
    classes::touch(&state.pool, class_group_id).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn get_class(state: State<'_, AppState>, class_group_id: i64) -> AppResult<ClassDetail> {
    read::load_course(&state.pool, class_group_id).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn delete_class(state: State<'_, AppState>, class_group_id: i64) -> AppResult<()> {
    classes::delete_class(&state.pool, class_group_id).await
}
