use crate::domain::analysis::CourseAnalysis;
use crate::domain::grades::model::GradeValue;
use crate::domain::grades::rules::points_needed_in_p2;
use crate::domain::AcademicStatus;

use super::model::{
    ClassProjection, DataStatus, MetricNote, PartialEvaluationAnalytics, PartialStatus,
    ProjectionStatus, StudentProjection, WeightBasis,
};

const EPSILON: f64 = 1e-9;

/// Proyección de cierre del segundo parcial.
///
/// No usa la nota final acumulada como si fuera definitiva: si algún parcial
/// sigue abierto, calcula cuánto falta y cuántos puntos quedan por disputar.
pub fn build_projection(
    course: &CourseAnalysis,
    partial1: Option<&PartialEvaluationAnalytics>,
    partial2: &PartialEvaluationAnalytics,
) -> Option<ClassProjection> {
    let analysis2 = course.partial2.as_ref()?;
    let partial1_status = partial1
        .map(|partial| partial.status)
        .unwrap_or(PartialStatus::Open);
    let definitive = partial1_status == PartialStatus::Closed
        && partial2.status == PartialStatus::Closed;
    let mut reference = analysis2
        .students
        .iter()
        .filter(|student| student.status != AcademicStatus::InProgress)
        .map(|student| student.np)
        .collect::<Vec<_>>();
    reference.sort_by(|left, right| {
        left.partial_cmp(right)
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    let percentile_available =
        partial2.data_status == DataStatus::Complete && reference.len() >= 10;

    let mut students = course
        .students
        .iter()
        .map(|student| {
            let partial_student = analysis2
                .students
                .iter()
                .find(|candidate| candidate.carnet == student.carnet);

            let mut notes = Vec::new();
            let np1 = student.np1;
            let np2 = student.np2;
            let need_total = np1.map(points_needed_in_p2);
            let need_remaining = match (need_total, np2) {
                (Some(need), Some(current)) => Some((need - current).max(0.0)),
                (Some(need), None) => Some(need),
                _ => None,
            };

            let (remaining_min, remaining_max) = if partial2.status == PartialStatus::Closed {
                (Some(0.0), Some(0.0))
            } else if partial2.weight_basis == WeightBasis::Equal {
                notes.push(MetricNote::WeightAssumed);
                (None, None)
            } else {
                let known_pending = partial_student
                    .map(|candidate| pending_points(candidate, partial2))
                    .unwrap_or(0.0);
                let undeclared = partial2
                    .pending_weight
                    .unwrap_or_else(|| (100.0 - partial2.observed_weight).max(0.0));
                if partial2.pending_weight.is_none() {
                    notes.push(MetricNote::StructureUnknown);
                }
                (Some(known_pending), Some(known_pending + undeclared))
            };

            if partial2
                .planned_total
                .is_some_and(|planned| partial2.observed_weight > planned + EPSILON)
            {
                notes.push(MetricNote::PlannedMismatch);
            }
            if remaining_max.is_some_and(|points| points > EPSILON) {
                notes.push(MetricNote::PendingEvaluations);
            }
            if partial_student.is_none() && !definitive {
                notes.push(MetricNote::LowCoverage);
            }
            if partial2.status == PartialStatus::Closed
                && partial_student
                    .is_some_and(|candidate| has_not_recorded(candidate))
            {
                notes.push(MetricNote::LowCoverage);
            }

            let required_rate_low = need_remaining
                .zip(remaining_max)
                .and_then(|(need, points)| (points > EPSILON).then_some(need / points));
            let required_rate_high = need_remaining
                .zip(remaining_min)
                .and_then(|(need, points)| (points > EPSILON).then_some(need / points));
            let required_percentile = if percentile_available {
                need_total.map(|need| percentile_of(&reference, need))
            } else {
                None
            };
            let percentile_n = if required_percentile.is_some() {
                reference.len()
            } else {
                0
            };
            let percentile_provisional =
                required_percentile.is_some() && partial2.status == PartialStatus::Open;

            let status = if definitive && student.final_grade.is_some() {
                ProjectionStatus::Definitive
            } else if np1.is_none() || partial_student.is_none() && !definitive {
                ProjectionStatus::Unknown
            } else {
                match (need_remaining, remaining_min, remaining_max) {
                    (Some(0.0), _, _) => ProjectionStatus::Feasible,
                    (Some(need), Some(min), Some(max)) => {
                        if need > max + EPSILON {
                            ProjectionStatus::Impossible
                        } else if need <= min + EPSILON {
                            ProjectionStatus::Feasible
                        } else {
                            ProjectionStatus::Conditional
                        }
                    }
                    _ => ProjectionStatus::Unknown,
                }
            };

            StudentProjection {
                carnet: student.carnet.clone(),
                name: student.name.clone(),
                np1,
                np2_current: np2,
                final_grade: student.final_grade,
                passed: student.passed,
                need_total,
                need_remaining,
                remaining_min,
                remaining_max,
                required_rate_low,
                required_rate_high,
                required_percentile,
                percentile_n,
                percentile_provisional,
                status,
                notes: dedupe(notes),
            }
        })
        .collect::<Vec<_>>();

    students.sort_by(|left, right| {
        status_rank(left.status)
            .cmp(&status_rank(right.status))
            .then_with(|| {
                right
                    .need_remaining
                    .unwrap_or(-1.0)
                    .partial_cmp(&left.need_remaining.unwrap_or(-1.0))
                    .unwrap_or(std::cmp::Ordering::Equal)
            })
            .then_with(|| left.name.cmp(&right.name))
    });

    Some(ClassProjection {
        partial1_status,
        partial2_status: partial2.status,
        planned_total: partial2.planned_total,
        observed_weight: partial2.observed_weight,
        pending_weight: partial2.pending_weight,
        data_status: partial2.data_status,
        students,
    })
}

fn pending_points(
    student: &crate::domain::analysis::StudentPartialSummary,
    partial: &PartialEvaluationAnalytics,
) -> f64 {
    student
        .grades
        .iter()
        .enumerate()
        .filter_map(|(index, grade)| {
            if !matches!(grade, GradeValue::NotRecorded) {
                return None;
            }
            partial.evaluations.get(index).map(|evaluation| evaluation.weight)
        })
        .sum()
}

fn has_not_recorded(student: &crate::domain::analysis::StudentPartialSummary) -> bool {
    student
        .grades
        .iter()
        .any(|grade| matches!(grade, GradeValue::NotRecorded))
}

fn percentile_of(sorted: &[f64], target: f64) -> f64 {
    if sorted.is_empty() {
        return 0.0;
    }
    let index = sorted.partition_point(|value| *value < target);
    if index >= sorted.len() {
        100.0
    } else {
        index as f64 / (sorted.len() - 1) as f64 * 100.0
    }
}

fn status_rank(status: ProjectionStatus) -> u8 {
    match status {
        ProjectionStatus::Impossible => 0,
        ProjectionStatus::Conditional => 1,
        ProjectionStatus::Unknown => 2,
        ProjectionStatus::Feasible => 3,
        ProjectionStatus::Definitive => 4,
    }
}

fn dedupe(notes: Vec<MetricNote>) -> Vec<MetricNote> {
    let mut result = Vec::with_capacity(notes.len());
    for note in notes {
        if !result.contains(&note) {
            result.push(note);
        }
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn status_order_puts_at_risk_first() {
        assert!(status_rank(ProjectionStatus::Impossible) < status_rank(ProjectionStatus::Conditional));
        assert!(status_rank(ProjectionStatus::Conditional) < status_rank(ProjectionStatus::Unknown));
        assert!(status_rank(ProjectionStatus::Feasible) < status_rank(ProjectionStatus::Definitive));
    }

    #[test]
    fn percentile_of_handles_edges_and_interior() {
        let values = [10.0, 20.0, 30.0];
        assert!((percentile_of(&values, 5.0) - 0.0).abs() < 1e-9);
        assert!((percentile_of(&values, 40.0) - 100.0).abs() < 1e-9);
        assert!((percentile_of(&values, 20.0) - 50.0).abs() < 1e-9);
    }
}
