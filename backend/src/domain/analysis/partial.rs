use serde::{Deserialize, Serialize};

use crate::domain::grades::model::{
    EvaluationKind, GradeValue, Gradebook, MaxScoreSource, ParseWarning,
};
use crate::domain::grades::rules::{
    GradeSource, evaluation_likely_not_applied, mathematically_possible, points_needed_in_p2,
};
use crate::domain::parsing::metadata::ClassMetadata;
use crate::domain::parsing::sheet::normalize_header;

use super::stats::{compute_dense_tops, compute_percentiles, mean, sample_std_dev};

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

/// Descriptor del avance del parcial según los puntos perdidos sobre los
/// puntos disponibles en las evaluaciones ya aplicadas. No es una proyección
/// ni una probabilidad de aprobar el curso.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum PartialPerformanceLevel {
    Excellent,
    Good,
    Medium,
    Low,
    VeryLow,
    NoData,
}

/// Clasifica el porcentaje de puntos perdidos sobre los disponibles.
pub fn partial_performance_level(lost_ratio: f64) -> PartialPerformanceLevel {
    if lost_ratio < 0.15 {
        PartialPerformanceLevel::Excellent
    } else if lost_ratio < 0.30 {
        PartialPerformanceLevel::Good
    } else if lost_ratio < 0.35 {
        PartialPerformanceLevel::Medium
    } else if lost_ratio < 0.40 {
        PartialPerformanceLevel::Low
    } else {
        PartialPerformanceLevel::VeryLow
    }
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
    /// Nivel de rendimiento del parcial según los puntos perdidos sobre los
    /// puntos disponibles en las evaluaciones aplicadas.
    pub level: PartialPerformanceLevel,
    pub percentile: Option<f64>,
    /// Posición por nota del parcial. Los empates comparten el mismo top.
    /// Es `None` cuando el estudiante no tiene evaluaciones aplicadas.
    pub top: Option<u32>,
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
    /// se realizaron).
    pub evaluated_total: f64,
    pub overall_average: Option<f64>,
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
        let student_nps = gradebook
            .records
            .iter()
            .map(|record| gradebook.np(record))
            .collect::<Vec<_>>();
        let percentiles = compute_percentiles(&student_nps);
        let tops = compute_dense_tops(&student_nps);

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
                let all_zero = evaluation_likely_not_applied(&scores, gradebook.records.len());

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

        let weight_basis = evaluated_weight_basis(gradebook);
        let evaluated_total = evaluations
            .iter()
            .filter(|evaluation| evaluation.applied)
            .map(|evaluation| evaluated_weight(evaluation, weight_basis))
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
                let in_progress = !record.grades.iter().enumerate().any(|(position, grade)| {
                    grade.is_applied()
                        && !evaluations
                            .get(position)
                            .is_some_and(|evaluation| evaluation.all_zero)
                });
                let lost_points = (!in_progress && evaluated_total > 0.0)
                    .then_some((evaluated_total - np).max(0.0));
                let level = lost_points
                    .map(|lost| partial_performance_level(lost / evaluated_total))
                    .unwrap_or(PartialPerformanceLevel::NoData);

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
                    level,
                    percentile: percentiles[index],
                    top: (!in_progress).then_some(tops[index]),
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
        let class = PartialClassSummary {
            student_count: students.len(),
            evaluation_count: evaluations.len(),
            declared_total,
            evaluated_total,
            overall_average: mean(&np_values),
            overall_std_dev: sample_std_dev(&np_values),
            in_progress_count: students
                .iter()
                .filter(|student| student.in_progress)
                .count(),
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
enum EvaluatedWeightBasis {
    Official,
    MaxScore,
    Equal,
}

fn evaluated_weight_basis(gradebook: &Gradebook) -> EvaluatedWeightBasis {
    let instruments = gradebook
        .evaluations
        .iter()
        .enumerate()
        .filter(|(_, evaluation)| !is_cec_name(&evaluation.name))
        .collect::<Vec<_>>();

    // Un examen todavía en blanco no debe forzar pesos iguales para todo el
    // parcial. Solo las evaluaciones con datos definen la escala.
    let active = instruments
        .iter()
        .copied()
        .filter(|(index, evaluation)| {
            instrument_has_scores(gradebook, *index, evaluation.max_score)
        })
        .collect::<Vec<_>>();
    let scale = if active.is_empty() {
        instruments
    } else {
        active
    };

    if !scale.is_empty()
        && scale
            .iter()
            .all(|(_, evaluation)| evaluation.weight_percent.is_some_and(|weight| weight > 0.0))
    {
        EvaluatedWeightBasis::Official
    } else if !scale.is_empty()
        && scale
            .iter()
            .all(|(_, evaluation)| evaluation.max_score.is_some_and(|max| max > 0.0))
    {
        EvaluatedWeightBasis::MaxScore
    } else {
        EvaluatedWeightBasis::Equal
    }
}

fn instrument_has_scores(
    gradebook: &Gradebook,
    index: usize,
    max_score: Option<f64>,
) -> bool {
    let mut has_value = false;
    let mut has_positive = false;
    for value in gradebook
        .records
        .iter()
        .filter_map(|record| record.grades.get(index))
        .filter_map(GradeValue::raw_score)
    {
        has_value = true;
        if value > 0.0 {
            has_positive = true;
            break;
        }
    }

    has_positive || (has_value && max_score.is_some_and(|max| max > 0.0))
}

fn is_cec_name(name: &str) -> bool {
    let compact = normalize_header(name).replace(' ', "");
    compact == "CEC" || compact.starts_with("CEC[") || compact.contains("DOCENTE")
}

fn evaluated_weight(evaluation: &EvaluationSummary, basis: EvaluatedWeightBasis) -> f64 {
    match basis {
        EvaluatedWeightBasis::Official => evaluation.weight_percent.unwrap_or(1.0),
        EvaluatedWeightBasis::MaxScore => evaluation.max_score.unwrap_or(1.0),
        EvaluatedWeightBasis::Equal => 1.0,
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

    fn gradebook(evaluations: Vec<EvaluationColumn>, records: Vec<GradeRecord>) -> Gradebook {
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
            analysis.students.iter().all(|student| !student.in_progress),
            "la práctica sí tiene notas y mantiene el parcial clasificado"
        );
        assert_eq!(
            analysis.class.evaluated_total, 10.0,
            "la evaluación all-zero no debe contar como punto evaluado"
        );
        assert_eq!(
            analysis.students[0].lost_points,
            Some(2.0),
            "los puntos perdidos se calculan sobre los puntos realmente evaluados"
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
        assert!(analysis.students.iter().all(|student| student.in_progress));
        assert_eq!(analysis.class.in_progress_count, 5);
    }

    #[test]
    fn equal_scores_share_top_and_percentile() {
        let gradebook = gradebook(
            vec![evaluation(0, "Práctica")],
            vec![
                record(
                    "1",
                    vec![GradeValue::Fraction {
                        obtained: 10.0,
                        total: 10.0,
                    }],
                ),
                record(
                    "2",
                    vec![GradeValue::Fraction {
                        obtained: 10.0,
                        total: 10.0,
                    }],
                ),
                record(
                    "3",
                    vec![GradeValue::Fraction {
                        obtained: 7.0,
                        total: 10.0,
                    }],
                ),
                record("4", vec![GradeValue::NotRecorded]),
            ],
        );

        let analysis = PartialAnalysis::from(&gradebook);

        assert_eq!(analysis.students[0].top, Some(1));
        assert_eq!(analysis.students[1].top, Some(1));
        assert_eq!(analysis.students[2].top, Some(2));
        assert_eq!(analysis.students[3].top, None);
        assert_eq!(analysis.students[0].percentile, Some(100.0));
        assert_eq!(analysis.students[1].percentile, Some(100.0));
        assert!(!analysis.students[2].in_progress);
        assert!(analysis.students[3].in_progress);
    }

    #[test]
    fn performance_level_uses_lost_point_bands() {
        assert_eq!(
            partial_performance_level(0.0),
            PartialPerformanceLevel::Excellent
        );
        assert_eq!(
            partial_performance_level(0.1499),
            PartialPerformanceLevel::Excellent
        );
        assert_eq!(
            partial_performance_level(0.15),
            PartialPerformanceLevel::Good
        );
        assert_eq!(
            partial_performance_level(0.2999),
            PartialPerformanceLevel::Good
        );
        assert_eq!(
            partial_performance_level(0.30),
            PartialPerformanceLevel::Medium
        );
        assert_eq!(
            partial_performance_level(0.3499),
            PartialPerformanceLevel::Medium
        );
        assert_eq!(
            partial_performance_level(0.35),
            PartialPerformanceLevel::Low
        );
        assert_eq!(
            partial_performance_level(0.3999),
            PartialPerformanceLevel::Low
        );
        assert_eq!(
            partial_performance_level(0.40),
            PartialPerformanceLevel::VeryLow
        );
        assert_eq!(
            partial_performance_level(1.0),
            PartialPerformanceLevel::VeryLow
        );
    }

    #[test]
    fn performance_level_is_computed_from_lost_points() {
        let gradebook = gradebook(
            vec![
                evaluation(0, "Práctica 1"),
                evaluation(1, "Práctica 2"),
                evaluation(2, "Práctica 3"),
            ],
            vec![
                record(
                    "1",
                    vec![
                        GradeValue::Fraction {
                            obtained: 9.0,
                            total: 10.0,
                        },
                        GradeValue::Fraction {
                            obtained: 9.0,
                            total: 10.0,
                        },
                        GradeValue::Fraction {
                            obtained: 9.0,
                            total: 10.0,
                        },
                    ],
                ),
                record(
                    "2",
                    vec![
                        GradeValue::Fraction {
                            obtained: 7.0,
                            total: 10.0,
                        },
                        GradeValue::Fraction {
                            obtained: 6.0,
                            total: 10.0,
                        },
                        GradeValue::Fraction {
                            obtained: 6.0,
                            total: 10.0,
                        },
                    ],
                ),
                record(
                    "3",
                    vec![
                        GradeValue::Fraction {
                            obtained: 6.0,
                            total: 10.0,
                        },
                        GradeValue::Fraction {
                            obtained: 6.0,
                            total: 10.0,
                        },
                        GradeValue::Fraction {
                            obtained: 6.0,
                            total: 10.0,
                        },
                    ],
                ),
            ],
        );

        let analysis = PartialAnalysis::from(&gradebook);

        assert_eq!(
            analysis.students[0].level,
            PartialPerformanceLevel::Excellent
        );
        assert_eq!(analysis.students[1].level, PartialPerformanceLevel::Low);
        assert_eq!(analysis.students[2].level, PartialPerformanceLevel::VeryLow);
    }

    #[test]
    fn single_graded_student_is_top_one() {
        let gradebook = gradebook(
            vec![evaluation(0, "Práctica")],
            vec![record(
                "1",
                vec![GradeValue::Fraction {
                    obtained: 8.0,
                    total: 10.0,
                }],
            )],
        );

        let analysis = PartialAnalysis::from(&gradebook);

        assert_eq!(analysis.students[0].top, Some(1));
        assert_eq!(analysis.students[0].percentile, Some(100.0));
    }

    #[test]
    fn pending_exam_without_scale_uses_other_max_scores() {
        let mut project = evaluation(0, "Proyecto");
        project.max_score = Some(25.0);
        project.weight_percent = None;
        let mut practice = evaluation(1, "Práctica");
        practice.max_score = Some(15.0);
        practice.weight_percent = None;
        let mut exam = evaluation(2, "Examen");
        exam.max_score = None;
        exam.max_score_source = MaxScoreSource::Unknown;
        exam.weight_percent = None;

        let gradebook = gradebook(
            vec![project, practice, exam],
            vec![record(
                "1",
                vec![
                    GradeValue::Fraction {
                        obtained: 20.0,
                        total: 25.0,
                    },
                    GradeValue::Fraction {
                        obtained: 12.0,
                        total: 15.0,
                    },
                    GradeValue::NotRecorded,
                ],
            )],
        );

        let analysis = PartialAnalysis::from(&gradebook);

        assert_eq!(analysis.class.evaluated_total, 40.0);
    }
}
