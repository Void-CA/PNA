use serde_json::json;
use sqlx::SqliteConnection;

use crate::app::error::{AppError, AppResult};
use crate::db::mapping::state_to_db;

use super::super::source::SourceFile;
use super::imports::prepare_import_version;
use super::rows::{upsert_enrollment, upsert_student};

pub(super) async fn persist_attendance(
    conn: &mut SqliteConnection,
    class_group_id: i64,
    partial_id: i64,
    source: &SourceFile,
    allow_older: bool,
    now: i64,
) -> AppResult<()> {
    let attendance = source
        .attendance()
        .ok_or_else(|| AppError::new("parse_error", "Archivo de asistencia inválido"))?;

    let summary = json!({
        "students": attendance.records.len(),
        "sessions": attendance.sessions.len(),
        "warnings": attendance.warnings.len(),
    });

    let Some(import_id) =
        prepare_import_version(conn, source, partial_id, allow_older, &summary, now).await?
    else {
        return Ok(());
    };

    // La asistencia es de solo lectura: al reimportar, el archivo es la fuente
    // de verdad y reemplaza por completo las sesiones y marcas del parcial.
    // Solo se limpian los campos que posee esta fuente.
    sqlx::query(
        "UPDATE partial_results SET \
            official_attendance_pct = NULL, attendance_import_id = NULL \
         WHERE partial_id = ?",
    )
    .bind(partial_id)
    .execute(&mut *conn)
    .await?;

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

    let mut session_ids = Vec::new();
    for session in &attendance.sessions {
        let session_date = session
            .date
            .clone()
            .unwrap_or_else(|| session.label.clone());

        let (id,): (i64,) = sqlx::query_as(
            "INSERT INTO attendance_sessions \
             (partial_id, session_date, label, position, held, import_id) \
             VALUES (?, ?, ?, ?, ?, ?) \
             ON CONFLICT(partial_id, session_date) DO UPDATE SET \
                label = excluded.label, position = excluded.position, held = excluded.held, \
                import_id = excluded.import_id \
             RETURNING id",
        )
        .bind(partial_id)
        .bind(&session_date)
        .bind(&session.label)
        .bind(session.position as i64)
        .bind(session.held)
        .bind(import_id)
        .fetch_one(&mut *conn)
        .await?;
        session_ids.push(id);
    }

    for record in &attendance.records {
        let student_id = upsert_student(conn, &record.carnet, &record.name, None, now).await?;
        let enrollment_id = upsert_enrollment(
            conn,
            class_group_id,
            student_id,
            record.program.as_deref(),
            now,
        )
        .await?;

        sqlx::query(
            "INSERT OR IGNORE INTO enrollment_sources (enrollment_id, import_id, created_at) \
             VALUES (?, ?, ?)",
        )
        .bind(enrollment_id)
        .bind(import_id)
        .bind(now)
        .execute(&mut *conn)
        .await?;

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
            "INSERT INTO partial_results \
             (enrollment_id, partial_id, official_attendance_pct, attendance_import_id) \
             VALUES (?, ?, ?, ?) \
             ON CONFLICT(enrollment_id, partial_id) DO UPDATE SET \
                official_attendance_pct = excluded.official_attendance_pct, \
                attendance_import_id = excluded.attendance_import_id",
        )
        .bind(enrollment_id)
        .bind(partial_id)
        .bind(record.official_percent)
        .bind(import_id)
        .execute(&mut *conn)
        .await?;
    }

    Ok(())
}
