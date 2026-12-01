use tauri::State;

use crate::app::error::AppResult;
use crate::app::state::AppState;

use super::dto::{ClassDetail, ClassListItem};
use super::lifecycle;
use super::queries::class_detail::load_course;
use super::queries::class_list::load_class_list;

#[tauri::command(rename_all = "snake_case")]
pub async fn list_classes(
    state: State<'_, AppState>,
    scope: Option<String>,
) -> AppResult<Vec<ClassListItem>> {
    load_class_list(&state.pool, scope.as_deref().unwrap_or("active"))
        .await
        .map_err(|error| error.with_operation("listar clases"))
}

#[tauri::command(rename_all = "snake_case")]
pub async fn set_class_pinned(
    state: State<'_, AppState>,
    class_group_id: i64,
    pinned: bool,
) -> AppResult<()> {
    lifecycle::set_pinned(&state.pool, class_group_id, pinned)
        .await
        .map_err(|error| error.with_operation("fijar clase"))
}

#[tauri::command(rename_all = "snake_case")]
pub async fn set_class_archived(
    state: State<'_, AppState>,
    class_group_id: i64,
    archived: bool,
) -> AppResult<()> {
    lifecycle::set_archived(&state.pool, class_group_id, archived)
        .await
        .map_err(|error| error.with_operation("archivar clase"))
}

#[tauri::command(rename_all = "snake_case")]
pub async fn touch_class(state: State<'_, AppState>, class_group_id: i64) -> AppResult<()> {
    lifecycle::touch(&state.pool, class_group_id)
        .await
        .map_err(|error| error.with_operation("abrir clase"))
}

#[tauri::command(rename_all = "snake_case")]
pub async fn get_class(state: State<'_, AppState>, class_group_id: i64) -> AppResult<ClassDetail> {
    load_course(&state.pool, class_group_id)
        .await
        .map_err(|error| error.with_operation("cargar clase"))
}

#[tauri::command(rename_all = "snake_case")]
pub async fn delete_class(state: State<'_, AppState>, class_group_id: i64) -> AppResult<()> {
    lifecycle::delete_class(&state.pool, class_group_id)
        .await
        .map_err(|error| error.with_operation("eliminar clase"))
}
