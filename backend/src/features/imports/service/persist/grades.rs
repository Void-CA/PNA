use serde_json::json;
use sqlx::SqliteConnection;

use crate::app::error::{AppError, AppResult};
use crate::domain::{AggregateKind, GradeValue, partial_closure};

use super::super::source::SourceFile;
use super::imports::prepare_import_version;
use super::mapping::{
    aggregate_kind_to_db, aggregate_value, cec_value, evaluation_kind_to_db, grade_to_columns,
    max_score_source_to_db,
};
use super::rows::{upsert_enrollment, upsert_student};

pub(super) async fn persist_grades(
    conn: &mut SqliteConnection,
    class_group_id: i64,
    partial_id: i64,
    source: &SourceFile,
    allow_older: bool,
    now: i64,
) -> AppResult<()> {
    let gradebook = source
        .gradebook()
        .ok_or_else(|| AppError::new("parse_error", "Archivo de notas inválido"))?;

    let summary = json!({
        "students": gradebook.records.len(),
        "evaluations": gradebook.evaluations.len(),
        "warnings": gradebook.warnings.len(),
    });

    let Some(import_id) =
        prepare_import_version(conn, source, partial_id, allow_older, &summary, now).await?
    else {
        return Ok(());
    };

    // Se limpian solo los campos que posee la fuente de notas. Los campos de
    // asistencia y su procedencia se conservan.
    sqlx::query(
        "UPDATE partial_results SET \
            acu = NULL, cec = NULL, exa = NULL, np = NULL, official_np = NULL, \
            computed_np = NULL, np_source = NULL, final_grade = NULL, final_source = NULL, \
            grades_import_id = NULL \
         WHERE partial_id = ?",
    )
    .bind(partial_id)
    .execute(&mut *conn)
    .await?;

    sqlx::query(
        "DELETE FROM grades WHERE evaluation_id IN \
         (SELECT id FROM evaluations WHERE partial_id = ?)",
    )
    .bind(partial_id)
    .execute(&mut *conn)
    .await?;
    sqlx::query("DELETE FROM evaluations WHERE partial_id = ?")
        .bind(partial_id)
        .execute(&mut *conn)
        .await?;
    sqlx::query("DELETE FROM aggregate_columns WHERE partial_id = ?")
        .bind(partial_id)
        .execute(&mut *conn)
        .await?;

    let mut evaluation_ids = Vec::new();
    for (position, evaluation) in gradebook.evaluations.iter().enumerate() {
        let (id,): (i64,) = sqlx::query_as(
            "INSERT INTO evaluations \
             (partial_id, name, position, kind, import_id, max_score, max_score_source, weight_percent) \
             VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id",
        )
        .bind(partial_id)
        .bind(&evaluation.name)
        .bind(position as i64)
        .bind(evaluation_kind_to_db(evaluation.kind))
        .bind(import_id)
        .bind(evaluation.max_score)
        .bind(max_score_source_to_db(evaluation.max_score_source))
        .bind(evaluation.weight_percent)
        .fetch_one(&mut *conn)
        .await?;
        evaluation_ids.push(id);
    }

    for (position, aggregate) in gradebook.aggregates.iter().enumerate() {
        sqlx::query(
            "INSERT INTO aggregate_columns \
             (partial_id, name, kind, position, weight_percent) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(partial_id)
        .bind(&aggregate.name)
        .bind(aggregate_kind_to_db(aggregate.kind))
        .bind(position as i64)
        .bind(aggregate.weight_percent)
        .execute(&mut *conn)
        .await?;
    }

    for record in &gradebook.records {
        let student_id = upsert_student(
            conn,
            &record.carnet,
            &record.name,
            record.email.as_deref(),
            now,
        )
        .await?;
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

        for (position, grade) in record.grades.iter().enumerate() {
            let Some(evaluation_id) = evaluation_ids.get(position) else {
                continue;
            };
            let (status, numeric_value, obtained, total, label) = grade_to_columns(grade);

            sqlx::query(
                "INSERT INTO grades \
                 (enrollment_id, evaluation_id, status, numeric_value, obtained, total, label) \
                 VALUES (?, ?, ?, ?, ?, ?, ?)",
            )
            .bind(enrollment_id)
            .bind(evaluation_id)
            .bind(status)
            .bind(numeric_value)
            .bind(obtained)
            .bind(total)
            .bind(label)
            .execute(&mut *conn)
            .await?;
        }

        let official_np = gradebook.official_np(record);
        let computed_np = record
            .grades
            .iter()
            .any(GradeValue::is_applied)
            .then(|| gradebook.computed_np(record));
        let np = official_np.or(computed_np);
        let np_source = official_np
            .map(|_| "official")
            .or_else(|| computed_np.map(|_| "computed"));
        let acu = aggregate_value(gradebook, record, AggregateKind::Acu);
        let cec = cec_value(gradebook, record);
        let exa = aggregate_value(gradebook, record, AggregateKind::Exa);
        let final_grade = gradebook.official_final(record);
        let final_source = final_grade.map(|_| "official");

        if np.is_none() && acu.is_none() && cec.is_none() && exa.is_none() && final_grade.is_none()
        {
            continue;
        }

        sqlx::query(
            "INSERT INTO partial_results \
             (enrollment_id, partial_id, acu, cec, exa, np, official_np, computed_np, np_source, \
              final_grade, final_source, grades_import_id) \
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) \
             ON CONFLICT(enrollment_id, partial_id) DO UPDATE SET \
                acu = excluded.acu, cec = excluded.cec, exa = excluded.exa, \
                np = excluded.np, official_np = excluded.official_np, \
                computed_np = excluded.computed_np, np_source = excluded.np_source, \
                final_grade = excluded.final_grade, final_source = excluded.final_source, \
                grades_import_id = excluded.grades_import_id",
        )
        .bind(enrollment_id)
        .bind(partial_id)
        .bind(acu)
        .bind(cec)
        .bind(exa)
        .bind(np)
        .bind(official_np)
        .bind(computed_np)
        .bind(np_source)
        .bind(final_grade)
        .bind(final_source)
        .bind(import_id)
        .execute(&mut *conn)
        .await?;
    }

    let closure = partial_closure(gradebook);
    sqlx::query("UPDATE partials SET status = ?, planned_total = 100 WHERE id = ?")
        .bind(if closure.closed { "closed" } else { "open" })
        .bind(partial_id)
        .execute(&mut *conn)
        .await?;

    Ok(())
}
