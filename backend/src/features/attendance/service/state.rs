use sqlx::{SqliteConnection, SqlitePool};

use crate::app::error::{AppError, AppResult};
use crate::features::attendance::dto::AttendanceSheet;
use crate::features::attendance::queries::load_sheet;

pub async fn set_state(
    pool: &SqlitePool,
    partial_id: i64,
    session_id: i64,
    enrollment_id: i64,
    state: &str,
) -> AppResult<AttendanceSheet> {
    let state = validate_state(state)?;
    ensure_session(pool, partial_id, session_id).await?;
    ensure_enrollment(pool, partial_id, enrollment_id).await?;

    let mut tx = pool.begin().await?;
    upsert_state(&mut tx, session_id, enrollment_id, state).await?;
    refresh_held(&mut tx, session_id).await?;
    tx.commit().await?;

    load_sheet(pool, partial_id).await
}

pub async fn bulk_set_state(
    pool: &SqlitePool,
    partial_id: i64,
    session_id: i64,
    state: &str,
) -> AppResult<AttendanceSheet> {
    let state = validate_state(state)?;
    ensure_session(pool, partial_id, session_id).await?;

    let enrollment_ids: Vec<i64> = sqlx::query_scalar(
        "SELECT e.id FROM enrollments e \
         WHERE e.class_group_id = (SELECT class_group_id FROM partials WHERE id = ?)",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    let mut tx = pool.begin().await?;
    for enrollment_id in enrollment_ids {
        upsert_state(&mut tx, session_id, enrollment_id, state).await?;
    }
    refresh_held(&mut tx, session_id).await?;
    tx.commit().await?;

    load_sheet(pool, partial_id).await
}

async fn upsert_state(
    conn: &mut SqliteConnection,
    session_id: i64,
    enrollment_id: i64,
    state: &str,
) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO attendance_records (enrollment_id, session_id, state) VALUES (?, ?, ?) \
         ON CONFLICT(enrollment_id, session_id) DO UPDATE SET state = excluded.state",
    )
    .bind(enrollment_id)
    .bind(session_id)
    .bind(state)
    .execute(&mut *conn)
    .await?;
    Ok(())
}

async fn refresh_held(conn: &mut SqliteConnection, session_id: i64) -> AppResult<()> {
    sqlx::query(
        "UPDATE attendance_sessions SET held = CASE WHEN EXISTS ( \
            SELECT 1 FROM attendance_records WHERE session_id = ? AND state != 'not_recorded' \
         ) THEN 1 ELSE 0 END WHERE id = ?",
    )
    .bind(session_id)
    .bind(session_id)
    .execute(&mut *conn)
    .await?;
    Ok(())
}

async fn ensure_session(pool: &SqlitePool, partial_id: i64, session_id: i64) -> AppResult<()> {
    let count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM attendance_sessions WHERE id = ? AND partial_id = ?",
    )
    .bind(session_id)
    .bind(partial_id)
    .fetch_one(pool)
    .await?;
    if count == 0 {
        return Err(AppError::new(
            "not_found",
            "La sesión no pertenece al parcial",
        ));
    }
    Ok(())
}

async fn ensure_enrollment(
    pool: &SqlitePool,
    partial_id: i64,
    enrollment_id: i64,
) -> AppResult<()> {
    let count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM enrollments e \
         WHERE e.id = ? AND e.class_group_id = (SELECT class_group_id FROM partials WHERE id = ?)",
    )
    .bind(enrollment_id)
    .bind(partial_id)
    .fetch_one(pool)
    .await?;
    if count == 0 {
        return Err(AppError::new(
            "not_found",
            "El estudiante no pertenece a esta clase",
        ));
    }
    Ok(())
}

fn validate_state(state: &str) -> AppResult<&str> {
    match state {
        "present" | "absent" | "justified" | "not_recorded" => Ok(state),
        _ => Err(AppError::new(
            "invalid_state",
            format!("Estado de asistencia inválido: {state}"),
        )),
    }
}
