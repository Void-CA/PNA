use std::collections::HashMap;

use pna_core::AttendanceState;
use sqlx::{Row, SqliteConnection, SqlitePool};

use crate::error::{AppError, AppResult};

use super::dto::{AttendanceSessionDto, AttendanceSheet, AttendanceSheetStudent};
use super::read::{metadata_for_partial, state_from_db};

pub async fn load_sheet(pool: &SqlitePool, partial_id: i64) -> AppResult<AttendanceSheet> {
    let partial = sqlx::query("SELECT id, ordinal FROM partials WHERE id = ?")
        .bind(partial_id)
        .fetch_optional(pool)
        .await?
        .ok_or_else(|| AppError::new("not_found", "El parcial no existe"))?;

    let metadata = metadata_for_partial(pool, partial_id).await?;

    let session_rows = sqlx::query(
        "SELECT id, session_date, label, position, held \
         FROM attendance_sessions WHERE partial_id = ? ORDER BY position, id",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    let sessions = session_rows
        .iter()
        .map(|row| {
            Ok(AttendanceSessionDto {
                id: row.try_get("id")?,
                date: row.try_get("session_date")?,
                label: row.try_get("label")?,
                position: row.try_get("position")?,
                held: row.try_get::<i64, _>("held")? != 0,
            })
        })
        .collect::<AppResult<Vec<_>>>()?;

    let enrollment_rows = sqlx::query(
        "SELECT e.id AS enrollment_id, s.carnet, s.name \
         FROM enrollments e \
         JOIN students s ON s.id = e.student_id \
         WHERE e.class_group_id = (SELECT class_group_id FROM partials WHERE id = ?) \
         ORDER BY s.name",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    let record_rows = sqlx::query(
        "SELECT ar.enrollment_id, ar.session_id, ar.state \
         FROM attendance_records ar \
         JOIN attendance_sessions s ON s.id = ar.session_id \
         WHERE s.partial_id = ?",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    let mut records: HashMap<(i64, i64), AttendanceState> = HashMap::new();
    for row in record_rows {
        records.insert(
            (row.try_get("enrollment_id")?, row.try_get("session_id")?),
            state_from_db(&row.try_get::<String, _>("state")?),
        );
    }

    let students = enrollment_rows
        .iter()
        .map(|row| {
            let enrollment_id: i64 = row.try_get("enrollment_id")?;
            let states = sessions
                .iter()
                .map(|session| {
                    records
                        .get(&(enrollment_id, session.id))
                        .cloned()
                        .unwrap_or(AttendanceState::NotRecorded)
                })
                .collect::<Vec<_>>();

            Ok(AttendanceSheetStudent {
                enrollment_id,
                carnet: row.try_get("carnet")?,
                name: row.try_get("name")?,
                states,
            })
        })
        .collect::<AppResult<Vec<_>>>()?;

    Ok(AttendanceSheet {
        partial_id,
        ordinal: partial.try_get("ordinal")?,
        metadata,
        sessions,
        students,
    })
}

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
    let partial_id: i64 =
        sqlx::query_scalar("SELECT partial_id FROM attendance_sessions WHERE id = ?")
            .bind(session_id)
            .fetch_optional(pool)
            .await?
            .ok_or_else(|| AppError::new("not_found", "La sesión no existe"))?;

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
    let partial_id: i64 =
        sqlx::query_scalar("SELECT partial_id FROM attendance_sessions WHERE id = ?")
            .bind(session_id)
            .fetch_optional(pool)
            .await?
            .ok_or_else(|| AppError::new("not_found", "La sesión no existe"))?;

    sqlx::query("DELETE FROM attendance_sessions WHERE id = ?")
        .bind(session_id)
        .execute(pool)
        .await?;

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
