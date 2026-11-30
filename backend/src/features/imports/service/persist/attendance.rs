use std::path::Path;

use serde_json::json;
use sqlx::SqliteConnection;

use crate::app::error::{AppError, AppResult};
use crate::db::mapping::state_to_db;

use super::super::source::{SourceFile, copy_source_file};
use super::imports::insert_import;
use super::rows::{upsert_enrollment, upsert_student};

pub(super) async fn persist_attendance(
    conn: &mut SqliteConnection,
    app_data_dir: &Path,
    class_group_id: i64,
    partial_id: i64,
    source: &SourceFile,
    now: i64,
) -> AppResult<()> {
    let attendance = source
        .attendance()
        .ok_or_else(|| AppError::new("parse_error", "Archivo de asistencia inválido"))?;

    // La asistencia es de solo lectura: al reimportar, el archivo es la fuente
    // de verdad y reemplaza por completo las sesiones y marcas del parcial.
    sqlx::query(
        "DELETE FROM attendance_records WHERE session_id IN \
         (SELECT id FROM attendance_sessions WHERE partial_id = ?)",
    )
    .bind(partial_id)
    .execute(&mut *conn)
    .await?;
    sqlx::query("DELETE FROM attendance_sessions WHERE partial_id = ?")
        .bind(partial_id)
        .execute(&mut *conn)
        .await?;
    sqlx::query("UPDATE partial_results SET official_attendance_pct = NULL WHERE partial_id = ?")
        .bind(partial_id)
        .execute(&mut *conn)
        .await?;

    let mut session_ids = Vec::new();
    for session in &attendance.sessions {
        let session_date = session
            .date
            .clone()
            .unwrap_or_else(|| session.label.clone());

        let (id,): (i64,) = sqlx::query_as(
            "INSERT INTO attendance_sessions \
             (partial_id, session_date, label, position, held) VALUES (?, ?, ?, ?, ?) \
             ON CONFLICT(partial_id, session_date) DO UPDATE SET \
                label = excluded.label, position = excluded.position, held = excluded.held \
             RETURNING id",
        )
        .bind(partial_id)
        .bind(&session_date)
        .bind(&session.label)
        .bind(session.position as i64)
        .bind(session.held)
        .fetch_one(&mut *conn)
        .await?;
        session_ids.push(id);
    }

    for record in &attendance.records {
        let student_id = upsert_student(conn, &record.carnet, &record.name, None, now).await?;
        let enrollment_id = upsert_enrollment(conn, class_group_id, student_id, now).await?;

        for (position, state) in record.states.iter().enumerate() {
            let Some(session_id) = session_ids.get(position) else {
                continue;
            };

            sqlx::query(
                "INSERT INTO attendance_records (enrollment_id, session_id, state) \
                 VALUES (?, ?, ?) \
                 ON CONFLICT(enrollment_id, session_id) DO UPDATE SET state = excluded.state",
            )
            .bind(enrollment_id)
            .bind(session_id)
            .bind(state_to_db(state))
            .execute(&mut *conn)
            .await?;
        }

        sqlx::query(
            "INSERT INTO partial_results (enrollment_id, partial_id, official_attendance_pct) \
             VALUES (?, ?, ?) \
             ON CONFLICT(enrollment_id, partial_id) DO UPDATE SET \
                official_attendance_pct = excluded.official_attendance_pct",
        )
        .bind(enrollment_id)
        .bind(partial_id)
        .bind(record.official_percent)
        .execute(&mut *conn)
        .await?;
    }

    let stored_path = copy_source_file(app_data_dir, source)?;
    insert_import(
        conn,
        source,
        partial_id,
        &stored_path,
        &json!({
            "students": attendance.records.len(),
            "sessions": attendance.sessions.len(),
            "warnings": attendance.warnings.len(),
        }),
    )
    .await?;

    Ok(())
}
