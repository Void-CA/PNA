use crate::domain::analysis::CourseAnalysis;
use crate::domain::grades::model::GradeValue;
use crate::domain::grades::rules::{PASSING_SCORE, final_grade, points_needed_in_p2};
use crate::domain::AcademicStatus;

use super::model::{
    ClassProjection, DataStatus, MetricNote, PartialEvaluationAnalytics, PartialStatus,
    ProjectionScenario, ProjectionStatus, ScenarioKind, StudentProjection, WeightBasis,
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

    let mut rates = analysis2
        .students
        .iter()
        .filter_map(|student| {
            let graded = graded_points(student, partial2);
            if graded > EPSILON {
                Some((student.np / graded).clamp(0.0, 1.0))
            } else {
                None
            }
        })
        .collect::<Vec<_>>();
    rates.sort_by(|left, right| {
        left.partial_cmp(right)
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    let has_rate_reference = rates.len() >= 5;
    let conservative_rate = has_rate_reference
        .then(|| quantile(&rates, 0.25))
        .flatten();
    let favorable_rate = has_rate_reference
        .then(|| quantile(&rates, 0.75))
        .flatten();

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
            } else if partial_student.is_none() {
                // Sin registro en el segundo parcial no hay forma honesta de
                // estimar cuántos puntos puede recuperar.
                (None, None)
            } else {
                let known_pending = partial_student
                    .map(|candidate| pending_points(candidate, partial2))
                    .unwrap_or(0.0);
                let likely_pending = partial_student
                    .map(|candidate| likely_pending_points(candidate, partial2))
                    .unwrap_or(0.0);
                let undeclared = partial2
                    .pending_weight
                    .unwrap_or_else(|| (100.0 - partial2.observed_weight).max(0.0));
                if partial2.pending_weight.is_none() {
                    notes.push(MetricNote::StructureUnknown);
                }
                (
                    Some(known_pending),
                    Some(known_pending + likely_pending + undeclared),
                )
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
                && partial_student.is_some_and(has_not_recorded)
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

            let graded = partial_student
                .map(|candidate| graded_points(candidate, partial2))
                .unwrap_or(0.0);
            let current_rate = (graded > EPSILON).then(|| {
                (np2.unwrap_or(0.0) / graded).clamp(0.0, 1.0)
            });
            let scenarios = if partial2.status == PartialStatus::Open {
                build_scenarios(ScenarioInputs {
                    np1,
                    np2_current: np2,
                    need_total,
                    remaining_max,
                    threshold_rate: required_rate_low,
                    current_rate,
                    conservative_rate,
                    favorable_rate,
                })
            } else {
                Vec::new()
            };

            let np2_evaluated = remaining_max
                .map(|remaining| (100.0 - remaining).clamp(0.0, 100.0));
            let np2_lost = np2
                .zip(np2_evaluated)
                .map(|(score, evaluated)| (evaluated - score).max(0.0));
            let np2_max_achievable = match (np2, remaining_max) {
                (Some(current), Some(remaining)) => Some(current + remaining),
                (None, Some(remaining)) => Some(remaining),
                _ => None,
            };
            let inconsistent_partials = partial1_status == PartialStatus::Open
                && partial2.status == PartialStatus::Closed;

            let status = if definitive && student.final_grade.is_some() {
                ProjectionStatus::Definitive
            } else if inconsistent_partials || np1.is_none() || partial_student.is_none() {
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
                np2_evaluated,
                np2_lost,
                np2_max_achievable,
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
                scenarios,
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

/// Puntos de evaluaciones con todo el grupo en 0. No son puntos perdidos
/// confirmados: se suman solo al máximo disponible de la proyección.
fn likely_pending_points(
    student: &crate::domain::analysis::StudentPartialSummary,
    partial: &PartialEvaluationAnalytics,
) -> f64 {
    student
        .grades
        .iter()
        .enumerate()
        .filter_map(|(index, grade)| {
            if matches!(grade, GradeValue::NotRecorded) {
                return None;
            }
            let evaluation = partial.evaluations.get(index)?;
            evaluation.all_zero.then_some(evaluation.weight)
        })
        .sum()
}

fn has_not_recorded(student: &crate::domain::analysis::StudentPartialSummary) -> bool {
    student
        .grades
        .iter()
        .any(|grade| matches!(grade, GradeValue::NotRecorded))
}

struct ScenarioInputs {
    np1: Option<f64>,
    np2_current: Option<f64>,
    need_total: Option<f64>,
    remaining_max: Option<f64>,
    threshold_rate: Option<f64>,
    current_rate: Option<f64>,
    conservative_rate: Option<f64>,
    favorable_rate: Option<f64>,
}

fn build_scenarios(inputs: ScenarioInputs) -> Vec<ProjectionScenario> {
    let ScenarioInputs {
        np1,
        np2_current,
        need_total,
        remaining_max,
        threshold_rate,
        current_rate,
        conservative_rate,
        favorable_rate,
    } = inputs;

    let (Some(np1), Some(remaining)) = (np1, remaining_max) else {
        return Vec::new();
    };
    if remaining <= EPSILON {
        return Vec::new();
    }

    let baseline = np2_current.unwrap_or(0.0);
    let mut scenarios = Vec::with_capacity(4);

    if let Some(need) = need_total {
        let reachable = threshold_rate.is_none_or(|rate| rate <= 1.0 + EPSILON);
        if need <= 100.0 + EPSILON && reachable {
            let np2_final = need.clamp(0.0, 100.0);
            let final_score = final_grade(np1, np2_final);
            scenarios.push(ProjectionScenario {
                kind: ScenarioKind::Threshold,
                np2_final: Some(np2_final),
                final_grade: Some(final_score),
                passed: Some(final_score >= PASSING_SCORE),
                rate: threshold_rate,
                provisional: true,
            });
        } else {
            scenarios.push(ProjectionScenario {
                kind: ScenarioKind::Threshold,
                np2_final: None,
                final_grade: None,
                passed: Some(false),
                rate: None,
                provisional: true,
            });
        }
    }

    for (kind, rate) in [
        (ScenarioKind::Conservative, conservative_rate),
        (ScenarioKind::Central, current_rate),
        (ScenarioKind::Favorable, favorable_rate),
    ] {
        let Some(rate) = rate else {
            scenarios.push(ProjectionScenario {
                kind,
                np2_final: None,
                final_grade: None,
                passed: None,
                rate: None,
                provisional: true,
            });
            continue;
        };
        let np2_final = (baseline + rate * remaining).clamp(0.0, 100.0);
        let final_score = final_grade(np1, np2_final);
        scenarios.push(ProjectionScenario {
            kind,
            np2_final: Some(np2_final),
            final_grade: Some(final_score),
            passed: Some(final_score >= PASSING_SCORE),
            rate: Some(rate),
            provisional: true,
        });
    }

    scenarios
}

fn graded_points(
    student: &crate::domain::analysis::StudentPartialSummary,
    partial: &PartialEvaluationAnalytics,
) -> f64 {
    student
        .grades
        .iter()
        .enumerate()
        .filter_map(|(index, grade)| {
            if !matches!(
                grade,
                GradeValue::Numeric(_) | GradeValue::Fraction { .. }
            ) {
                return None;
            }
            let evaluation = partial.evaluations.get(index)?;
            if evaluation.all_zero {
                return None;
            }
            Some(evaluation.weight)
        })
        .sum()
}

fn quantile(sorted: &[f64], q: f64) -> Option<f64> {
    if sorted.is_empty() {
        return None;
    }
    let position = q.clamp(0.0, 1.0) * (sorted.len() - 1) as f64;
    let lower = position.floor() as usize;
    let upper = position.ceil() as usize;
    if lower == upper {
        Some(sorted[lower])
    } else {
        let weight = position - lower as f64;
        Some(sorted[lower] * (1.0 - weight) + sorted[upper] * weight)
    }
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
    use crate::domain::grades::model::{
        EvaluationColumn, EvaluationKind, GradeRecord, MaxScoreSource, Gradebook,
    };
    use crate::domain::parsing::metadata::ClassMetadata;

    fn evaluation(position: usize, name: &str, max: f64, weight: f64) -> EvaluationColumn {
        EvaluationColumn {
            name: name.to_string(),
            index: position,
            kind: if name == "Examen" {
                EvaluationKind::Exam
            } else {
                EvaluationKind::Ordinary
            },
            max_score: Some(max),
            max_score_source: MaxScoreSource::Fraction,
            weight_percent: Some(weight),
        }
    }

    fn record(carnet: &str, grades: Vec<GradeValue>) -> GradeRecord {
        GradeRecord {
            carnet: carnet.to_string(),
            name: format!("Estudiante {carnet}"),
            email: None,
            program: None,
            grades,
            aggregates: Vec::new(),
        }
    }

    fn gradebook(
        evaluations: Vec<EvaluationColumn>,
        records: Vec<GradeRecord>,
    ) -> Gradebook {
        Gradebook {
            metadata: ClassMetadata::default(),
            evaluations,
            aggregates: Vec::new(),
            records,
            warnings: Vec::new(),
        }
    }

    #[test]
    fn status_order_puts_at_risk_first() {
        assert!(status_rank(ProjectionStatus::Impossible) < status_rank(ProjectionStatus::Conditional));
        assert!(status_rank(ProjectionStatus::Conditional) < status_rank(ProjectionStatus::Unknown));
        assert!(status_rank(ProjectionStatus::Feasible) < status_rank(ProjectionStatus::Definitive));
    }

    #[test]
    fn all_zero_evaluation_remains_available_for_projection() {
        let partial1 = gradebook(
            vec![evaluation(0, "Examen", 100.0, 100.0)],
            vec![record("1", vec![GradeValue::Numeric(50.0)])],
        );
        let partial2 = gradebook(
            vec![
                evaluation(0, "Práctica", 20.0, 20.0),
                evaluation(1, "Examen", 80.0, 80.0),
            ],
            vec![
                record(
                    "1",
                    vec![GradeValue::Numeric(10.0), GradeValue::Numeric(0.0)],
                ),
                record(
                    "2",
                    vec![GradeValue::Numeric(12.0), GradeValue::Numeric(0.0)],
                ),
                record(
                    "3",
                    vec![GradeValue::Numeric(8.0), GradeValue::Numeric(0.0)],
                ),
                record(
                    "4",
                    vec![GradeValue::Numeric(6.0), GradeValue::Numeric(0.0)],
                ),
                record(
                    "5",
                    vec![GradeValue::Numeric(4.0), GradeValue::Numeric(0.0)],
                ),
            ],
        );
        let course = CourseAnalysis::build(Some(&partial1), Some(&partial2), None, None);
        let analytics1 =
            PartialEvaluationAnalytics::build(&partial1, PartialStatus::Closed, Some(100.0));
        let analytics2 =
            PartialEvaluationAnalytics::build(&partial2, PartialStatus::Open, Some(100.0));

        assert!(analytics2.evaluations[1].all_zero);

        let projection = build_projection(&course, Some(&analytics1), &analytics2).unwrap();
        let student = projection
            .students
            .iter()
            .find(|student| student.carnet == "1")
            .unwrap();

        assert_eq!(student.need_remaining, Some(79.0));
        assert_eq!(
            student.remaining_min,
            Some(0.0),
            "los puntos de una evaluación probablemente no realizada no están garantizados"
        );
        assert_eq!(
            student.remaining_max,
            Some(80.0),
            "el examen con todo en 0 sigue disponible como puntos por disputar"
        );
        assert_eq!(
            student.status,
            ProjectionStatus::Conditional,
            "la evaluación probablemente no realizada deja la proyección condicional"
        );
        assert_eq!(student.np2_evaluated, Some(20.0));
    }

    #[test]
    fn percentile_of_handles_edges_and_interior() {
        let values = [10.0, 20.0, 30.0];
        assert!((percentile_of(&values, 5.0) - 0.0).abs() < 1e-9);
        assert!((percentile_of(&values, 40.0) - 100.0).abs() < 1e-9);
        assert!((percentile_of(&values, 20.0) - 50.0).abs() < 1e-9);
    }

    #[test]
    fn quantile_interpolates() {
        let values = [0.0, 1.0];
        assert!((quantile(&values, 0.25).unwrap() - 0.25).abs() < 1e-9);
        assert!((quantile(&values, 0.75).unwrap() - 0.75).abs() < 1e-9);
        assert!(quantile(&[], 0.5).is_none());
    }
}
