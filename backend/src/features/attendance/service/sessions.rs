use sqlx::SqlitePool;

use crate::app::error::{AppError, AppResult};
use crate::features::attendance::dto::AttendanceSheet;
use crate::features::attendance::queries::load_sheet;

pub async fn create_session(
    pool: &SqlitePool,
    partial_id: i64,
    date: &str,
    label: Option<&str>,
) -> AppResult<AttendanceSheet> {
    let date = validate_date(date)?;
    ensure_partial(pool, partial_id).await?;

    let position: i64 = sqlx::query_scalar(
        "SELECT COALESCE(MAX(position), -1) + 1 FROM attendance_sessions WHERE partial_id = ?",
    )
    .bind(partial_id)
    .fetch_one(pool)
    .await?;

    let label = label
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or(date);

    sqlx::query(
        "INSERT INTO attendance_sessions (partial_id, session_date, label, position, held) \
         VALUES (?, ?, ?, ?, 0)",
    )
    .bind(partial_id)
    .bind(date)
    .bind(label)
    .bind(position)
    .execute(pool)
    .await
    .map_err(|error| {
        eprintln!("[pna] create session error: {error:?}");
        let message = if error.to_string().contains("UNIQUE") {
            "Ya existe una sesión con esa fecha."
        } else {
            "No se pudo crear la sesión. Intenta de nuevo."
        };
        AppError::new("session_conflict", message)
    })?;

    load_sheet(pool, partial_id).await
}

pub async fn update_session(
    pool: &SqlitePool,
    session_id: i64,
    date: &str,
    label: Option<&str>,
) -> AppResult<AttendanceSheet> {
    let date = validate_date(date)?;
    let partial_id = partial_id_for_session(pool, session_id).await?;

    let label = label
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or(date);

    sqlx::query("UPDATE attendance_sessions SET session_date = ?, label = ? WHERE id = ?")
        .bind(date)
        .bind(label)
        .bind(session_id)
        .execute(pool)
        .await
        .map_err(|error| {
            eprintln!("[pna] update session error: {error:?}");
            let message = if error.to_string().contains("UNIQUE") {
                "Ya existe una sesión con esa fecha."
            } else {
                "No se pudo actualizar la sesión. Intenta de nuevo."
            };
            AppError::new("session_conflict", message)
        })?;

    load_sheet(pool, partial_id).await
}

pub async fn delete_session(pool: &SqlitePool, session_id: i64) -> AppResult<AttendanceSheet> {
    let partial_id = partial_id_for_session(pool, session_id).await?;

    sqlx::query("DELETE FROM attendance_sessions WHERE id = ?")
        .bind(session_id)
        .execute(pool)
        .await?;

    load_sheet(pool, partial_id).await
}

async fn partial_id_for_session(pool: &SqlitePool, session_id: i64) -> AppResult<i64> {
    sqlx::query_scalar("SELECT partial_id FROM attendance_sessions WHERE id = ?")
        .bind(session_id)
        .fetch_optional(pool)
        .await?
        .ok_or_else(|| AppError::new("not_found", "La sesión no existe"))
}

async fn ensure_partial(pool: &SqlitePool, partial_id: i64) -> AppResult<()> {
    let exists: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM partials WHERE id = ?")
        .bind(partial_id)
        .fetch_one(pool)
        .await?;
    if exists == 0 {
        return Err(AppError::new("not_found", "El parcial no existe"));
    }
    Ok(())
}

fn validate_date(date: &str) -> AppResult<&str> {
    let value = date.trim();
    let bytes = value.as_bytes();
    if value.len() == 10 && bytes[4] == b'-' && bytes[7] == b'-' {
        return Ok(value);
    }
    Err(AppError::new(
        "invalid_date",
        "La fecha debe tener el formato YYYY-MM-DD",
    ))
}
