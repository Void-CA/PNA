use std::collections::HashMap;

use sqlx::{Row, SqlitePool};

use crate::app::error::{AppError, AppResult};
use crate::db::mapping::state_from_db;
use crate::db::metadata::metadata_for_partial;
use crate::domain::AttendanceState;

use super::dto::{AttendanceSessionDto, AttendanceSheet, AttendanceSheetStudent};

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
