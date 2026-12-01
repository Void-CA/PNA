use std::collections::HashMap;

use sqlx::{Row, SqlitePool};

use crate::app::error::AppResult;
use crate::db::mapping::{looks_like_iso_date, state_from_db};
use crate::db::metadata::metadata_for_partial;
use crate::db::warnings::warnings_for_partial;
use crate::domain::{AttendanceRecord, AttendanceSession, AttendanceState, AttendanceSheet};
use crate::features::classes::queries::enrollments::load_enrollments;

/// Modelo de lectura de la asistencia persistida, con la importación activa
/// que le dio origen.
pub struct StoredAttendance {
    pub attendance: AttendanceSheet,
    pub active_import_id: Option<i64>,
}

pub async fn load_attendance(
    pool: &SqlitePool,
    partial_id: i64,
) -> AppResult<Option<StoredAttendance>> {
    let session_rows = sqlx::query(
        "SELECT id, session_date, label, position, held \
         FROM attendance_sessions WHERE partial_id = ? ORDER BY position",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    if session_rows.is_empty() {
        return Ok(None);
    }

    let metadata = metadata_for_partial(pool, partial_id).await?;
    let sessions = session_rows
        .iter()
        .map(|row| {
            let date: String = row.try_get("session_date")?;
            Ok(AttendanceSession {
                date: if looks_like_iso_date(&date) {
                    Some(date)
                } else {
                    None
                },
                label: row.try_get("label")?,
                position: row.try_get::<i64, _>("position")? as usize,
                held: row.try_get::<i64, _>("held")? != 0,
            })
        })
        .collect::<AppResult<Vec<_>>>()?;

    let enrollments = load_enrollments(pool, partial_id).await?;

    let record_rows = sqlx::query(
        "SELECT ar.enrollment_id, s.position, ar.state \
         FROM attendance_records ar \
         JOIN attendance_sessions s ON s.id = ar.session_id \
         WHERE s.partial_id = ?",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    let mut states: HashMap<(i64, i64), AttendanceState> = HashMap::new();
    for row in record_rows {
        let enrollment_id: i64 = row.try_get("enrollment_id")?;
        let position: i64 = row.try_get("position")?;
        let state: String = row.try_get("state")?;
        states.insert((enrollment_id, position), state_from_db(&state));
    }

    let percent_rows = sqlx::query(
        "SELECT enrollment_id, official_attendance_pct \
         FROM partial_results WHERE partial_id = ?",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    let mut official_percent: HashMap<i64, Option<f64>> = HashMap::new();
    for row in percent_rows {
        official_percent.insert(
            row.try_get("enrollment_id")?,
            row.try_get("official_attendance_pct")?,
        );
    }

    let records = enrollments
        .iter()
        .map(|enrollment| {
            let values = (0..sessions.len())
                .map(|position| {
                    states
                        .get(&(enrollment.enrollment_id, position as i64))
                        .cloned()
                        .unwrap_or(AttendanceState::NotRecorded)
                })
                .collect::<Vec<_>>();

            AttendanceRecord {
                carnet: enrollment.carnet.clone(),
                name: enrollment.name.clone(),
                program: enrollment.program.clone(),
                states: values,
                official_percent: official_percent
                    .get(&enrollment.enrollment_id)
                    .copied()
                    .flatten(),
            }
        })
        .collect::<Vec<_>>();

    let warnings = warnings_for_partial(pool, partial_id, "attendance").await?;
    let active_import_id: Option<i64> = sqlx::query_scalar(
        "SELECT id FROM imports \
         WHERE partial_id = ? AND kind = 'attendance' AND active = 1 LIMIT 1",
    )
    .bind(partial_id)
    .fetch_optional(pool)
    .await?;

    Ok(Some(StoredAttendance {
        attendance: AttendanceSheet {
            metadata,
            sessions,
            records,
            warnings,
        },
        active_import_id,
    }))
}
