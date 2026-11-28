use tauri::State;

use crate::app::error::AppResult;
use crate::app::state::AppState;

use super::dto::AttendanceSheet;
use super::queries;
use super::service;

#[tauri::command(rename_all = "snake_case")]
pub async fn get_attendance_sheet(
    state: State<'_, AppState>,
    partial_id: i64,
) -> AppResult<AttendanceSheet> {
    queries::load_sheet(&state.pool, partial_id).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn set_attendance(
    state: State<'_, AppState>,
    partial_id: i64,
    session_id: i64,
    enrollment_id: i64,
    attendance_state: String,
) -> AppResult<AttendanceSheet> {
    service::set_state(
        &state.pool,
        partial_id,
        session_id,
        enrollment_id,
        &attendance_state,
    )
    .await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn bulk_set_attendance(
    state: State<'_, AppState>,
    partial_id: i64,
    session_id: i64,
    attendance_state: String,
) -> AppResult<AttendanceSheet> {
    service::bulk_set_state(&state.pool, partial_id, session_id, &attendance_state).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn create_attendance_session(
    state: State<'_, AppState>,
    partial_id: i64,
    date: String,
    label: Option<String>,
) -> AppResult<AttendanceSheet> {
    service::create_session(&state.pool, partial_id, &date, label.as_deref()).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn update_attendance_session(
    state: State<'_, AppState>,
    session_id: i64,
    date: String,
    label: Option<String>,
) -> AppResult<AttendanceSheet> {
    service::update_session(&state.pool, session_id, &date, label.as_deref()).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn delete_attendance_session(
    state: State<'_, AppState>,
    session_id: i64,
) -> AppResult<AttendanceSheet> {
    service::delete_session(&state.pool, session_id).await
}
