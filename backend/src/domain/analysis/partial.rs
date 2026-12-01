use serde::{Deserialize, Serialize};

use crate::domain::grades::model::{
    EvaluationKind, GradeValue, MaxScoreSource, ParseWarning, Gradebook,
};
use crate::domain::grades::rules::{
    GradeSource, evaluation_likely_not_applied, mathematically_possible, points_needed_in_p2,
};
use crate::domain::parsing::metadata::ClassMetadata;
use crate::domain::parsing::sheet::normalize_header;

use super::risk::{AcademicRisk, academic_risk_from_percent};
use super::stats::{compute_percentiles, mean, sample_std_dev};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EvaluationSummary {
    pub id: String,
    pub name: String,
    pub position: usize,
    pub kind: EvaluationKind,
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
    /// Todos los estudiantes tienen 0 en esta evaluación. Es probable que aún
    /// no se haya realizado; `applied` queda en `false` en ese caso.
    pub all_zero: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StudentPartialSummary {
    pub carnet: String,
    pub name: String,
    pub email: Option<String>,
    pub program: Option<String>,
    pub np: f64,
    pub np_source: GradeSource,
    pub official_np: Option<f64>,
    pub computed_np: f64,
    pub declared_total: f64,
    pub grades: Vec<GradeValue>,
    pub lost_points: Option<f64>,
    /// Porcentaje de puntos obtenidos sobre los puntos evaluados de la clase.
    /// Es una medida descriptiva de rendimiento, no una proyección.
    pub performance_pct: Option<f64>,
    pub percentile: Option<f64>,
    /// Banda descriptiva 70/60/50 sobre `performance_pct`. No es un riesgo de
    /// aprobación del curso.
    pub risk: AcademicRisk,
    /// No hay evaluaciones aplicadas para este estudiante.
    pub in_progress: bool,
    pub official_final: Option<f64>,
    pub points_needed_in_p2: f64,
    pub mathematically_possible: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PartialClassSummary {
    pub student_count: usize,
    pub evaluation_count: usize,
    pub declared_total: f64,
    /// Puntos de las evaluaciones aplicadas (excluye las que probablemente no
    /// se realizaron). Es el denominador del rendimiento.
    pub evaluated_total: f64,
    pub overall_average: Option<f64>,
    /// Promedio simple del rendimiento individual sobre puntos evaluados.
    pub overall_performance: Option<f64>,
    pub overall_std_dev: Option<f64>,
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

impl From<&Gradebook> for PartialAnalysis {
    fn from(gradebook: &Gradebook) -> Self {
        let declared_total = gradebook.declared_total();
        let mut percentiles = compute_percentiles(
            &gradebook
                .records
                .iter()
                .map(|record| gradebook.np(record))
                .collect::<Vec<_>>(),
        );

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
                let all_zero =
                    evaluation_likely_not_applied(&scores, gradebook.records.len());

                EvaluationSummary {
                    id: format!("eval-{position}"),
                    name: evaluation.name.clone(),
                    position,
                    kind: evaluation.kind,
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
                    applied: !scores.is_empty() && !all_zero,
                    all_zero,
                }
            })
            .collect::<Vec<_>>();

        let weight_basis = performance_weight_basis(gradebook);
        let evaluated_total = evaluations
            .iter()
            .filter(|evaluation| evaluation.applied)
            .map(|evaluation| performance_weight(evaluation, weight_basis))
            .sum::<f64>();

        let mut students = gradebook
            .records
            .iter()
            .enumerate()
            .map(|(index, record)| {
                let np = gradebook.np(record);
                let official_np = gradebook.official_np(record);
                let computed_np = gradebook.computed_np(record);
                let np_source = if official_np.is_some() {
                    GradeSource::Official
                } else if record.grades.iter().any(GradeValue::is_applied) {
                    GradeSource::Computed
                } else {
                    GradeSource::Missing
                };
                // Una evaluación con todo el grupo en 0 no debería convertir al
                // estudiante en "reprobado": probablemente aún no se aplicó.
                let in_progress = !record.grades.iter().enumerate().any(
                    |(position, grade)| {
                        grade.is_applied()
                            && !evaluations
                                .get(position)
                                .is_some_and(|evaluation| evaluation.all_zero)
                    },
                );
                let performance_pct = (!in_progress && evaluated_total > 0.0)
                    .then_some(np / evaluated_total * 100.0);
                let lost_points = performance_pct
                    .map(|_| (evaluated_total - np).max(0.0));

                let risk = academic_risk_from_percent(performance_pct);

                StudentPartialSummary {
                    carnet: record.carnet.clone(),
                    name: record.name.clone(),
                    email: record.email.clone(),
                    program: record.program.clone(),
                    np,
                    np_source,
                    official_np,
                    computed_np,
                    declared_total,
                    grades: record.grades.clone(),
                    lost_points,
                    performance_pct,
                    percentile: percentiles[index].take(),
                    risk,
                    in_progress,
                    official_final: gradebook.official_final(record),
                    points_needed_in_p2: points_needed_in_p2(np),
                    mathematically_possible: mathematically_possible(np),
                }
            })
            .collect::<Vec<_>>();

        let np_values = students
            .iter()
            .map(|student| student.np)
            .collect::<Vec<_>>();
        let performance_values = students
            .iter()
            .filter(|student| !student.in_progress)
            .filter_map(|student| student.performance_pct)
            .collect::<Vec<_>>();
        let class = PartialClassSummary {
            student_count: students.len(),
            evaluation_count: evaluations.len(),
            declared_total,
            evaluated_total,
            overall_average: mean(&np_values),
            overall_performance: mean(&performance_values),
            overall_std_dev: sample_std_dev(&np_values),
            in_progress_count: students.iter().filter(|student| student.in_progress).count(),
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

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum PerformanceWeightBasis {
    Official,
    MaxScore,
    Equal,
}

fn performance_weight_basis(gradebook: &Gradebook) -> PerformanceWeightBasis {
    let instruments = gradebook
        .evaluations
        .iter()
        .filter(|evaluation| !is_cec_name(&evaluation.name))
        .collect::<Vec<_>>();

    if !instruments.is_empty()
        && instruments
            .iter()
            .all(|evaluation| evaluation.weight_percent.is_some_and(|weight| weight > 0.0))
    {
        PerformanceWeightBasis::Official
    } else if !instruments.is_empty()
        && instruments
            .iter()
            .all(|evaluation| evaluation.max_score.is_some_and(|max| max > 0.0))
    {
        PerformanceWeightBasis::MaxScore
    } else {
        PerformanceWeightBasis::Equal
    }
}

fn is_cec_name(name: &str) -> bool {
    let compact = normalize_header(name).replace(' ', "");
    compact == "CEC" || compact.starts_with("CEC[") || compact.contains("DOCENTE")
}

fn performance_weight(
    evaluation: &EvaluationSummary,
    basis: PerformanceWeightBasis,
) -> f64 {
    match basis {
        PerformanceWeightBasis::Official => evaluation.weight_percent.unwrap_or(1.0),
        PerformanceWeightBasis::MaxScore => evaluation.max_score.unwrap_or(1.0),
        PerformanceWeightBasis::Equal => 1.0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::grades::model::{EvaluationColumn, EvaluationKind, GradeRecord};

    fn evaluation(position: usize, name: &str) -> EvaluationColumn {
        EvaluationColumn {
            name: name.to_string(),
            index: position,
            kind: if name == "Examen" {
                EvaluationKind::Exam
            } else {
                EvaluationKind::Ordinary
            },
            max_score: Some(10.0),
            max_score_source: MaxScoreSource::Fraction,
            weight_percent: Some(10.0),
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
    fn all_zero_evaluation_is_probably_not_applied() {
        let gradebook = gradebook(
            vec![evaluation(0, "Práctica"), evaluation(1, "Examen")],
            vec![
                record(
                    "1",
                    vec![
                        GradeValue::Fraction {
                            obtained: 8.0,
                            total: 10.0,
                        },
                        GradeValue::Numeric(0.0),
                    ],
                ),
                record(
                    "2",
                    vec![
                        GradeValue::Fraction {
                            obtained: 6.0,
                            total: 10.0,
                        },
                        GradeValue::Numeric(0.0),
                    ],
                ),
                record(
                    "3",
                    vec![
                        GradeValue::Fraction {
                            obtained: 7.0,
                            total: 10.0,
                        },
                        GradeValue::Numeric(0.0),
                    ],
                ),
                record(
                    "4",
                    vec![
                        GradeValue::Fraction {
                            obtained: 5.0,
                            total: 10.0,
                        },
                        GradeValue::Numeric(0.0),
                    ],
                ),
                record(
                    "5",
                    vec![
                        GradeValue::Fraction {
                            obtained: 4.0,
                            total: 10.0,
                        },
                        GradeValue::Numeric(0.0),
                    ],
                ),
            ],
        );

        let analysis = PartialAnalysis::from(&gradebook);
        let practice = &analysis.evaluations[0];
        let exam = &analysis.evaluations[1];

        assert!(practice.applied);
        assert!(!practice.all_zero);
        assert!(exam.all_zero);
        assert!(
            !exam.applied,
            "una evaluación con todo el grupo en 0 no cuenta como aplicada"
        );
        assert!(
            analysis
                .students
                .iter()
                .all(|student| !student.in_progress),
            "la práctica sí tiene notas y mantiene el parcial clasificado"
        );
        assert_eq!(
            analysis.class.evaluated_total, 10.0,
            "la evaluación all-zero no debe entrar al denominador del rendimiento"
        );
        assert_eq!(
            analysis.students[0].performance_pct,
            Some(80.0),
            "el rendimiento se calcula sobre los puntos realmente evaluados"
        );
    }

    #[test]
    fn all_zero_partial_keeps_students_in_progress() {
        let gradebook = gradebook(
            vec![evaluation(0, "Examen")],
            vec![
                record("1", vec![GradeValue::Numeric(0.0)]),
                record("2", vec![GradeValue::Numeric(0.0)]),
                record("3", vec![GradeValue::Numeric(0.0)]),
                record("4", vec![GradeValue::Numeric(0.0)]),
                record("5", vec![GradeValue::Numeric(0.0)]),
            ],
        );

        let analysis = PartialAnalysis::from(&gradebook);

        assert!(analysis.evaluations[0].all_zero);
        assert!(!analysis.evaluations[0].applied);
        assert!(
            analysis
                .students
                .iter()
                .all(|student| student.in_progress)
        );
        assert_eq!(analysis.class.in_progress_count, 5);
    }
}
