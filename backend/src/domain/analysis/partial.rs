use serde::{Deserialize, Serialize};

use crate::domain::grades::model::{
    GradeValue, MaxScoreSource, ParseWarning, ParsedGradebook,
};
use crate::domain::grades::rules::{
    AcademicStatus, mathematically_possible, partial_status, points_needed_in_p2,
};
use crate::domain::parsing::metadata::ClassMetadata;

use super::stats::{compute_percentiles, mean, sample_std_dev};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EvaluationSummary {
    pub id: String,
    pub name: String,
    pub position: usize,
    pub max_score: Option<f64>,
    pub max_score_source: MaxScoreSource,
    pub weight_percent: Option<f64>,
    pub average: Option<f64>,
    pub std_dev: Option<f64>,
    pub highest_score: Option<f64>,
    pub lowest_score: Option<f64>,
    pub evaluated_count: usize,
    pub missing_count: usize,
    pub applied: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StudentPartialSummary {
    pub carnet: String,
    pub name: String,
    pub email: Option<String>,
    pub program: Option<String>,
    pub np: f64,
    pub official_np: Option<f64>,
    pub computed_np: f64,
    pub declared_total: f64,
    pub grades: Vec<GradeValue>,
    pub lost_points: Option<f64>,
    pub progress_pct: Option<f64>,
    pub percentile: Option<f64>,
    pub status: AcademicStatus,
    pub official_final: Option<f64>,
    pub points_needed_in_p2: f64,
    pub mathematically_possible: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PartialClassSummary {
    pub student_count: usize,
    pub evaluation_count: usize,
    pub declared_total: f64,
    pub overall_average: Option<f64>,
    pub overall_std_dev: Option<f64>,
    pub approved_count: usize,
    pub failed_count: usize,
    pub on_track_count: usize,
    pub warning_count: usize,
    pub critical_count: usize,
    pub in_progress_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PartialAnalysis {
    pub metadata: ClassMetadata,
    pub evaluations: Vec<EvaluationSummary>,
    pub students: Vec<StudentPartialSummary>,
    pub class: PartialClassSummary,
    pub warnings: Vec<ParseWarning>,
}

impl From<&ParsedGradebook> for PartialAnalysis {
    fn from(gradebook: &ParsedGradebook) -> Self {
        let declared_total = gradebook.declared_total();
        let mut percentiles = compute_percentiles(
            &gradebook
                .records
                .iter()
                .map(|record| gradebook.np(record))
                .collect::<Vec<_>>(),
        );

        let mut students = gradebook
            .records
            .iter()
            .enumerate()
            .map(|(index, record)| {
                let np = gradebook.np(record);
                let official_np = gradebook.official_np(record);
                let computed_np = gradebook.computed_np(record);
                let lost_points = if declared_total > 0.0 {
                    Some((declared_total - np).max(0.0))
                } else {
                    None
                };
                let progress_pct = if declared_total > 0.0 {
                    Some(np / declared_total * 100.0)
                } else {
                    None
                };

                let applied = record.grades.iter().any(GradeValue::is_applied);

                StudentPartialSummary {
                    carnet: record.carnet.clone(),
                    name: record.name.clone(),
                    email: record.email.clone(),
                    program: record.program.clone(),
                    np,
                    official_np,
                    computed_np,
                    declared_total,
                    grades: record.grades.clone(),
                    lost_points,
                    progress_pct,
                    percentile: percentiles[index].take(),
                    status: if applied {
                        partial_status(np, declared_total)
                    } else {
                        AcademicStatus::InProgress
                    },
                    official_final: gradebook.official_final(record),
                    points_needed_in_p2: points_needed_in_p2(np),
                    mathematically_possible: mathematically_possible(np),
                }
            })
            .collect::<Vec<_>>();

        let evaluations = gradebook
            .evaluations
            .iter()
            .enumerate()
            .map(|(position, evaluation)| {
                let scores = gradebook
                    .records
                    .iter()
                    .filter_map(|record| record.grades.get(position))
                    .filter_map(GradeValue::raw_score)
                    .collect::<Vec<_>>();

                EvaluationSummary {
                    id: format!("eval-{position}"),
                    name: evaluation.name.clone(),
                    position,
                    max_score: evaluation.max_score,
                    max_score_source: evaluation.max_score_source,
                    weight_percent: evaluation.weight_percent,
                    average: mean(&scores),
                    std_dev: sample_std_dev(&scores),
                    highest_score: scores
                        .iter()
                        .copied()
                        .reduce(|current, value| current.max(value)),
                    lowest_score: scores
                        .iter()
                        .copied()
                        .reduce(|current, value| current.min(value)),
                    evaluated_count: scores.len(),
                    missing_count: gradebook.records.len().saturating_sub(scores.len()),
                    applied: !scores.is_empty(),
                }
            })
            .collect::<Vec<_>>();

        let np_values = students
            .iter()
            .map(|student| student.np)
            .collect::<Vec<_>>();
        let class = PartialClassSummary {
            student_count: students.len(),
            evaluation_count: evaluations.len(),
            declared_total,
            overall_average: mean(&np_values),
            overall_std_dev: sample_std_dev(&np_values),
            approved_count: count_status(&students, AcademicStatus::Approved),
            failed_count: count_status(&students, AcademicStatus::Failed),
            on_track_count: count_status(&students, AcademicStatus::OnTrack),
            warning_count: count_status(&students, AcademicStatus::Warning),
            critical_count: count_status(&students, AcademicStatus::Critical),
            in_progress_count: count_status(&students, AcademicStatus::InProgress),
        };

        // Ordenar por nota descendente deja una vista más útil en el frontend.
        students.sort_by(|a, b| b.np.partial_cmp(&a.np).unwrap_or(std::cmp::Ordering::Equal));

        Self {
            metadata: gradebook.metadata.clone(),
            evaluations,
            students,
            class,
            warnings: gradebook.warnings.clone(),
        }
    }
}

fn count_status(students: &[StudentPartialSummary], status: AcademicStatus) -> usize {
    students
        .iter()
        .filter(|student| student.status == status)
        .count()
}
