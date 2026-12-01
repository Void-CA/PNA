use std::path::Path;

use serde_json::json;
use sqlx::SqliteConnection;

use crate::app::error::{AppError, AppResult};
use crate::domain::AggregateKind;

use super::super::source::{SourceFile, copy_source_file};
use super::imports::insert_import;
use super::mapping::{
    aggregate_kind_to_db, aggregate_value, cec_value, evaluation_kind_to_db, grade_to_columns,
    max_score_source_to_db,
};
use super::rows::{upsert_enrollment, upsert_student};

pub(super) async fn persist_grades(
    conn: &mut SqliteConnection,
    app_data_dir: &Path,
    class_group_id: i64,
    partial_id: i64,
    source: &SourceFile,
    now: i64,
) -> AppResult<()> {
    let gradebook = source
        .gradebook()
        .ok_or_else(|| AppError::new("parse_error", "Archivo de notas inválido"))?;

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
             (partial_id, name, position, kind, max_score, max_score_source, weight_percent) \
             VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id",
        )
        .bind(partial_id)
        .bind(&evaluation.name)
        .bind(position as i64)
        .bind(evaluation_kind_to_db(evaluation.kind))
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
        let enrollment_id = upsert_enrollment(conn, class_group_id, student_id, now).await?;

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

        let np = gradebook.official_np(record).or_else(|| {
            let computed = gradebook.computed_np(record);
            (computed > 0.0).then_some(computed)
        });
        let acu = aggregate_value(gradebook, record, AggregateKind::Acu);
        let cec = cec_value(gradebook, record);
        let exa = aggregate_value(gradebook, record, AggregateKind::Exa);
        let final_grade = gradebook.official_final(record);

        sqlx::query(
            "INSERT INTO partial_results \
             (enrollment_id, partial_id, acu, cec, exa, np, final_grade) \
             VALUES (?, ?, ?, ?, ?, ?, ?) \
             ON CONFLICT(enrollment_id, partial_id) DO UPDATE SET \
                acu = excluded.acu, cec = excluded.cec, exa = excluded.exa, \
                np = excluded.np, final_grade = excluded.final_grade",
        )
        .bind(enrollment_id)
        .bind(partial_id)
        .bind(acu)
        .bind(cec)
        .bind(exa)
        .bind(np)
        .bind(final_grade)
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
            "students": gradebook.records.len(),
            "evaluations": gradebook.evaluations.len(),
            "warnings": gradebook.warnings.len(),
        }),
    )
    .await?;

    Ok(())
}
