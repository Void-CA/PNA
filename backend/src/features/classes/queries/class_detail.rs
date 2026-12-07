use sqlx::{Row, SqlitePool};

use crate::app::error::{AppError, AppResult};
use crate::db::metadata::metadata_for_class_group;
use crate::domain::{
    ClassAnalytics, CourseAnalysis, PartialEvaluationAnalytics, PartialStatus,
    TOTAL_PARTIAL_POINTS, build_analysis_dataset, build_p1_projection, build_projection,
};
use crate::features::attendance::read::load_attendance;
use crate::features::classes::dto::{ClassDetail, ClassInconsistency};

use super::gradebook::load_gradebook;
use super::imports::load_imports;
use super::partials::load_partials;

pub async fn load_course(pool: &SqlitePool, class_group_id: i64) -> AppResult<ClassDetail> {
    let metadata = metadata_for_class_group(pool, class_group_id).await?;
    let mut partials = load_partials(pool, class_group_id).await?;
    let imports = load_imports(pool, class_group_id).await?;
    let lifecycle =
        sqlx::query("SELECT pinned, archived_at, last_opened_at FROM class_groups WHERE id = ?")
            .bind(class_group_id)
            .fetch_optional(pool)
            .await?
            .ok_or_else(|| AppError::new("not_found", "La clase no existe"))?;

    let mut partial1 = None;
    let mut partial2 = None;
    let mut attendance1 = None;
    let mut attendance2 = None;

    for partial in &partials {
        let gradebook = load_gradebook(pool, partial.id)
            .await?
            .map(|stored| stored.gradebook);
        let attendance = load_attendance(pool, partial.id)
            .await?
            .map(|stored| stored.attendance);

        match partial.ordinal {
            1 => {
                partial1 = gradebook;
                attendance1 = attendance;
            }
            2 => {
                partial2 = gradebook;
                attendance2 = attendance;
            }
            _ => {}
        }
    }

    let partial1_closed = is_closed(&partials, 1);
    let partial2_closed = is_closed(&partials, 2);

    let mut course = CourseAnalysis::build(
        partial1.as_ref(),
        partial2.as_ref(),
        attendance1.as_ref(),
        attendance2.as_ref(),
    );
    let finals_are_definitive = partial1_closed && partial2_closed;
    course.set_definitive(finals_are_definitive);

    let partial1_analytics = partial1.as_ref().map(|gradebook| {
        PartialEvaluationAnalytics::build(
            gradebook,
            status_for(partial1_closed),
            Some(TOTAL_PARTIAL_POINTS),
        )
    });
    let partial2_analytics = partial2.as_ref().map(|gradebook| {
        PartialEvaluationAnalytics::build(
            gradebook,
            status_for(partial2_closed),
            Some(TOTAL_PARTIAL_POINTS),
        )
    });
    let projection = partial2_analytics
        .as_ref()
        .and_then(|analytics| build_projection(&course, partial1_analytics.as_ref(), analytics))
        .or_else(|| {
            partial1_analytics
                .as_ref()
                .and_then(|analytics| build_p1_projection(&course, analytics))
        });

    let mut inconsistencies = Vec::new();
    let partial2_started = partial2
        .as_ref()
        .is_some_and(|gradebook| gradebook.has_applied_grades())
        || attendance2.is_some();
    if partial2_started && !partial1_closed {
        inconsistencies.push(ClassInconsistency {
            code: "second_partial_before_first_closed".to_string(),
            message: "El segundo parcial ya tiene datos, pero el primer parcial no tiene examen registrado. Revisa la carga: el segundo parcial no debería iniciar antes de cerrar el primero.".to_string(),
        });
    }

    for partial in &mut partials {
        let (gradebook, analytics, closed) = match partial.ordinal {
            1 => (
                partial1.as_ref(),
                partial1_analytics.as_ref(),
                partial1_closed,
            ),
            2 => (
                partial2.as_ref(),
                partial2_analytics.as_ref(),
                partial2_closed,
            ),
            _ => (None, None, false),
        };

        partial.status = if closed { "closed" } else { "open" }.to_string();
        partial.status_reason = closed.then(|| "exam".to_string());
        partial.planned_total = Some(TOTAL_PARTIAL_POINTS);
        partial.expected_total = TOTAL_PARTIAL_POINTS;
        partial.observed_total = analytics.map(|analytics| analytics.evaluated_weight);
        partial.pending_total = analytics.and_then(|analytics| {
            analytics
                .planned_total
                .map(|planned| (planned - analytics.evaluated_weight).max(0.0))
        });
        partial.has_applied_grades =
            gradebook.is_some_and(|gradebook| gradebook.has_applied_grades());
    }

    let analytics = ClassAnalytics {
        partial1: partial1_analytics,
        partial2: partial2_analytics,
        projection,
    };

    let dataset = build_analysis_dataset(
        &course,
        &analytics,
        partial1.as_ref(),
        partial2.as_ref(),
    );

    Ok(ClassDetail {
        class_group_id,
        metadata,
        partials,
        imports,
        course,
        analytics,
        dataset,
        inconsistencies,
        pinned: lifecycle.try_get::<i64, _>("pinned")? != 0,
        archived: lifecycle
            .try_get::<Option<i64>, _>("archived_at")?
            .is_some(),
        last_opened_at: lifecycle.try_get("last_opened_at")?,
    })
}

fn status_for(closed: bool) -> PartialStatus {
    if closed {
        PartialStatus::Closed
    } else {
        PartialStatus::Open
    }
}

fn is_closed(partials: &[crate::features::classes::dto::PartialInfo], ordinal: i64) -> bool {
    partials
        .iter()
        .find(|partial| partial.ordinal == ordinal)
        .is_some_and(|partial| partial.status == "closed")
}
