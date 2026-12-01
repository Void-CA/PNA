use std::collections::HashMap;

use sqlx::{Row, SqlitePool};

use crate::app::error::AppResult;
use crate::db::mapping::{
    parse_aggregate_kind, parse_evaluation_kind, parse_max_score_source,
};
use crate::db::metadata::metadata_for_partial;
use crate::db::warnings::warnings_for_partial;
use crate::domain::{
    AggregateColumn, AggregateKind, EvaluationColumn, GradeRecord, GradeValue, Gradebook,
};

use super::enrollments::load_enrollments;

/// Modelo de lectura del gradebook persistido.
///
/// A diferencia del hecho de dominio, conserva la identidad de la importación
/// activa que le dio origen. El dominio consume `gradebook`; la capa de
/// consulta conserva `active_import_id`.
pub struct StoredGradebook {
    pub gradebook: Gradebook,
    pub active_import_id: Option<i64>,
}

pub async fn load_gradebook(
    pool: &SqlitePool,
    partial_id: i64,
) -> AppResult<Option<StoredGradebook>> {
    let evaluation_rows = sqlx::query(
        "SELECT id, name, position, kind, max_score, max_score_source, weight_percent \
         FROM evaluations WHERE partial_id = ? ORDER BY position",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    if evaluation_rows.is_empty() {
        return Ok(None);
    }

    let metadata = metadata_for_partial(pool, partial_id).await?;
    let evaluations = evaluation_rows
        .iter()
        .map(|row| {
            let source: String = row.try_get("max_score_source")?;
            let kind: String = row.try_get("kind")?;
            Ok(EvaluationColumn {
                index: row.try_get::<i64, _>("position")? as usize,
                name: row.try_get("name")?,
                kind: parse_evaluation_kind(&kind),
                max_score: row.try_get("max_score")?,
                max_score_source: parse_max_score_source(&source),
                weight_percent: row.try_get("weight_percent")?,
            })
        })
        .collect::<AppResult<Vec<_>>>()?;

    let aggregate_rows = sqlx::query(
        "SELECT name, kind, position, weight_percent \
         FROM aggregate_columns WHERE partial_id = ? ORDER BY position",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    let aggregates = aggregate_rows
        .iter()
        .map(|row| {
            let kind: String = row.try_get("kind")?;
            Ok(AggregateColumn {
                name: row.try_get("name")?,
                index: row.try_get::<i64, _>("position")? as usize,
                kind: parse_aggregate_kind(&kind),
                weight_percent: row.try_get("weight_percent")?,
            })
        })
        .collect::<AppResult<Vec<_>>>()?;

    let enrollments = load_enrollments(pool, partial_id).await?;

    let grade_rows = sqlx::query(
        "SELECT g.enrollment_id, g.evaluation_id, g.status, g.numeric_value, g.obtained, \
                g.total, g.label \
         FROM grades g \
         JOIN evaluations ev ON ev.id = g.evaluation_id \
         WHERE ev.partial_id = ?",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    let mut grades: HashMap<(i64, i64), GradeValue> = HashMap::new();
    for row in grade_rows {
        let enrollment_id: i64 = row.try_get("enrollment_id")?;
        let evaluation_id: i64 = row.try_get("evaluation_id")?;
        grades.insert((enrollment_id, evaluation_id), grade_from_row(&row)?);
    }

    let result_rows = sqlx::query(
        "SELECT enrollment_id, acu, cec, exa, official_np, final_grade \
         FROM partial_results WHERE partial_id = ?",
    )
    .bind(partial_id)
    .fetch_all(pool)
    .await?;

    let mut results: HashMap<i64, StoredPartialResult> = HashMap::new();
    for row in result_rows {
        results.insert(
            row.try_get("enrollment_id")?,
            StoredPartialResult {
                acu: row.try_get("acu")?,
                cec: row.try_get("cec")?,
                exa: row.try_get("exa")?,
                official_np: row.try_get("official_np")?,
                final_grade: row.try_get("final_grade")?,
            },
        );
    }

    let records = enrollments
        .iter()
        .filter_map(|enrollment| {
            let grade_values = evaluation_rows
                .iter()
                .map(|row| {
                    let evaluation_id: i64 = row.try_get("id").unwrap_or_default();
                    grades
                        .get(&(enrollment.enrollment_id, evaluation_id))
                        .cloned()
                        .unwrap_or(GradeValue::NotRecorded)
                })
                .collect::<Vec<_>>();

            let result = results.get(&enrollment.enrollment_id);
            let aggregate_values = aggregates
                .iter()
                .map(|aggregate| match aggregate.kind {
                    AggregateKind::Acu => result.and_then(|value| value.acu),
                    AggregateKind::Cec => result.and_then(|value| value.cec),
                    AggregateKind::Exa => result.and_then(|value| value.exa),
                    AggregateKind::Np => result.and_then(|value| value.official_np),
                    AggregateKind::Final => result.and_then(|value| value.final_grade),
                    AggregateKind::Other => None,
                })
                .map(|value| value.map(GradeValue::Numeric).unwrap_or(GradeValue::NotRecorded))
                .collect::<Vec<_>>();

            let has_grade_data = grade_values
                .iter()
                .chain(aggregate_values.iter())
                .any(|value| !matches!(value, GradeValue::NotRecorded));
            if !has_grade_data {
                return None;
            }

            Some(GradeRecord {
                carnet: enrollment.carnet.clone(),
                name: enrollment.name.clone(),
                email: enrollment.email.clone(),
                program: enrollment.program.clone(),
                grades: grade_values,
                aggregates: aggregate_values,
            })
        })
        .collect::<Vec<_>>();

    let warnings = warnings_for_partial(pool, partial_id, "grades").await?;
    let active_import_id: Option<i64> = sqlx::query_scalar(
        "SELECT id FROM imports \
         WHERE partial_id = ? AND kind = 'grades' AND active = 1 LIMIT 1",
    )
    .bind(partial_id)
    .fetch_optional(pool)
    .await?;

    Ok(Some(StoredGradebook {
        gradebook: Gradebook {
            metadata,
            evaluations,
            aggregates,
            records,
            warnings,
        },
        active_import_id,
    }))
}
#[derive(Debug, Clone, Default)]
struct StoredPartialResult {
    acu: Option<f64>,
    cec: Option<f64>,
    exa: Option<f64>,
    official_np: Option<f64>,
    final_grade: Option<f64>,
}

fn grade_from_row(row: &sqlx::sqlite::SqliteRow) -> AppResult<GradeValue> {
    let status: String = row.try_get("status")?;
    Ok(match status.as_str() {
        "numeric" => GradeValue::Numeric(
            row.try_get::<Option<f64>, _>("numeric_value")?
                .unwrap_or(0.0),
        ),
        "fraction" => GradeValue::Fraction {
            obtained: row.try_get::<Option<f64>, _>("obtained")?.unwrap_or(0.0),
            total: row.try_get::<Option<f64>, _>("total")?.unwrap_or(0.0),
        },
        "withdrawn" => GradeValue::Withdrawn,
        "not_recorded" => GradeValue::NotRecorded,
        "label" => GradeValue::Label(
            row.try_get::<Option<String>, _>("label")?
                .unwrap_or_default(),
        ),
        _ => GradeValue::Absent,
    })
}
