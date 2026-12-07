use std::collections::{HashMap, HashSet};

use serde::Serialize;

use crate::domain::analysis::{
    AttendanceAnalysis, AttendanceRight, CourseAnalysis, PartialAnalysis,
};
use crate::domain::grades::{
    AcademicStatus, EvaluationKind, GradeSource, GradeValue, Gradebook, MaxScoreSource,
};

use super::context::{EvaluationContext, EvaluationSeries};
use super::model::{
    ClassAnalytics, ClassProjection, ConsistencyBand, DataStatus, EvaluationRole,
    PartialEvaluationAnalytics, PartialStatus, WeightBasis,
};

/// Dataset canónico para las exploraciones de Análisis.
///
/// Es una vista derivada, no una segunda fuente de verdad: la normalización y
/// la ponderación siguen las mismas reglas que la analítica del backend. El
/// frontend consume este dataset en lugar de reconstruir `GradeValue`.
#[derive(Debug, Clone, Serialize)]
pub struct AnalysisDataset {
    pub students: Vec<AnalysisStudent>,
    pub evaluations: Vec<AnalysisEvaluation>,
    pub partials: AnalysisPartials,
    pub scores: Vec<AnalysisScore>,
    pub profiles: Vec<AnalysisProfile>,
    pub attendance: Vec<AnalysisAttendance>,
    pub projections: Option<ClassProjection>,
    pub evidence: AnalysisDatasetEvidence,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalysisPartials {
    pub partial1: Option<AnalysisPartialInfo>,
    pub partial2: Option<AnalysisPartialInfo>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalysisStudent {
    pub carnet: String,
    pub name: String,
    pub program: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalysisPartialInfo {
    pub ordinal: u8,
    pub status: PartialStatus,
    pub planned_total: Option<f64>,
    pub evaluated_weight: f64,
    pub observed_weight: f64,
    pub pending_weight: Option<f64>,
    pub data_status: DataStatus,
    pub weight_basis: WeightBasis,
    pub has_attendance: bool,
    pub student_count: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalysisEvaluation {
    pub id: String,
    pub name: String,
    pub position: usize,
    pub partial: u8,
    pub kind: EvaluationKind,
    pub role: EvaluationRole,
    pub max_score: Option<f64>,
    pub max_score_source: MaxScoreSource,
    pub weight: f64,
    pub weight_basis: WeightBasis,
    pub applied: bool,
    pub all_zero: bool,
    pub evaluated_count: usize,
    pub coverage: f64,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalysisScore {
    pub carnet: String,
    pub evaluation_id: String,
    pub partial: u8,
    pub pct: Option<f64>,
    pub missing_reason: Option<AnalysisMissingReason>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum AnalysisMissingReason {
    NotRecorded,
    Absent,
    Withdrawn,
    Label,
    MaxUnknown,
    OutOfRange,
    AllZero,
    NotApplied,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalysisProfile {
    pub carnet: String,
    pub name: String,
    pub partial1: Option<AnalysisPartialProfile>,
    pub partial2: Option<AnalysisPartialProfile>,
    pub final_grade: Option<f64>,
    pub final_is_definitive: bool,
    pub final_top: Option<u32>,
    pub final_percentile: Option<f64>,
    pub outcome: AcademicStatus,
    pub attendance_pct: Option<f64>,
    pub attendance_right: AttendanceRight,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalysisPartialProfile {
    pub np: f64,
    pub np_source: GradeSource,
    pub percentile: Option<f64>,
    pub top: Option<u32>,
    pub in_progress: bool,
    pub ordinary_pct: Option<f64>,
    pub exam_pct: Option<f64>,
    pub context_gap: Option<f64>,
    pub mean_pct: Option<f64>,
    pub sd_pct: Option<f64>,
    pub range_pct: Option<f64>,
    pub evaluations_used: usize,
    pub ordinary_count: usize,
    pub coverage: f64,
    pub consistency_band: ConsistencyBand,
    pub attendance_pct: Option<f64>,
    pub attendance_right: AttendanceRight,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalysisAttendance {
    pub carnet: String,
    pub partial: u8,
    pub pct: Option<f64>,
    pub official_pct: Option<f64>,
    pub right: AttendanceRight,
    pub present: usize,
    pub absent: usize,
    pub justified: usize,
    pub other: usize,
    pub not_recorded: usize,
    pub total_sessions: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalysisDatasetEvidence {
    pub student_count: usize,
    pub partial1: Option<AnalysisPartialEvidence>,
    pub partial2: Option<AnalysisPartialEvidence>,
    pub roster: AnalysisRosterEvidence,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalysisPartialEvidence {
    pub status: PartialStatus,
    pub data_status: DataStatus,
    pub weight_basis: WeightBasis,
    pub roster_size: usize,
    pub coverage_by_evaluation: Vec<AnalysisEvaluationCoverage>,
    pub missing_by_reason: Vec<AnalysisMissingCount>,
    pub all_zero_evaluation_ids: Vec<String>,
    pub max_source_counts: Vec<AnalysisMaxSourceCount>,
    pub profiles_with_ordinary: usize,
    pub profiles_with_context_gap: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalysisEvaluationCoverage {
    pub evaluation_id: String,
    pub evaluated_count: usize,
    pub coverage: f64,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalysisMissingCount {
    pub reason: AnalysisMissingReason,
    pub count: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalysisMaxSourceCount {
    pub source: MaxScoreSource,
    pub count: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalysisRosterEvidence {
    pub partial1: usize,
    pub partial2: usize,
    pub attendance1: usize,
    pub attendance2: usize,
    pub only_partial1: usize,
    pub only_partial2: usize,
}

struct PartialBuild {
    info: Option<AnalysisPartialInfo>,
    evaluations: Vec<AnalysisEvaluation>,
    scores: Vec<AnalysisScore>,
    profiles: HashMap<String, AnalysisPartialProfile>,
    evidence: Option<AnalysisPartialEvidence>,
}

impl PartialBuild {
    fn empty() -> Self {
        Self {
            info: None,
            evaluations: Vec::new(),
            scores: Vec::new(),
            profiles: HashMap::new(),
            evidence: None,
        }
    }
}

pub fn build_analysis_dataset(
    course: &CourseAnalysis,
    analytics: &ClassAnalytics,
    gradebook1: Option<&Gradebook>,
    gradebook2: Option<&Gradebook>,
) -> AnalysisDataset {
    let partial1 = build_partial(
        1,
        course.partial1.as_ref(),
        analytics.partial1.as_ref(),
        course.attendance1.as_ref(),
        gradebook1,
    );
    let partial2 = build_partial(
        2,
        course.partial2.as_ref(),
        analytics.partial2.as_ref(),
        course.attendance2.as_ref(),
        gradebook2,
    );

    let profiles = course
        .students
        .iter()
        .map(|student| AnalysisProfile {
            carnet: student.carnet.clone(),
            name: student.name.clone(),
            partial1: partial1.profiles.get(&student.carnet).cloned(),
            partial2: partial2.profiles.get(&student.carnet).cloned(),
            final_grade: student.final_grade,
            final_is_definitive: student.final_is_definitive,
            final_top: student.final_top,
            final_percentile: student.final_percentile,
            outcome: student.outcome,
            attendance_pct: student.attendance_pct,
            attendance_right: student.attendance_right,
        })
        .collect::<Vec<_>>();

    let mut evaluations = partial1.evaluations.clone();
    evaluations.extend(partial2.evaluations.clone());

    let mut scores = partial1.scores.clone();
    scores.extend(partial2.scores.clone());

    let evidence = build_dataset_evidence(course, &partial1, &partial2);

    AnalysisDataset {
        students: course
            .students
            .iter()
            .map(|student| AnalysisStudent {
                carnet: student.carnet.clone(),
                name: student.name.clone(),
                program: student.program.clone(),
            })
            .collect(),
        evaluations,
        partials: AnalysisPartials {
            partial1: partial1.info,
            partial2: partial2.info,
        },
        scores,
        profiles,
        attendance: build_attendance(course),
        projections: analytics.projection.clone(),
        evidence,
    }
}

fn build_partial(
    ordinal: u8,
    partial: Option<&PartialAnalysis>,
    analytics: Option<&PartialEvaluationAnalytics>,
    attendance: Option<&AttendanceAnalysis>,
    gradebook: Option<&Gradebook>,
) -> PartialBuild {
    let (Some(partial), Some(analytics), Some(gradebook)) = (partial, analytics, gradebook) else {
        return PartialBuild::empty();
    };

    let context = EvaluationContext::from_gradebook_with_basis(gradebook, analytics.weight_basis);
    let all_zero_by_position = context
        .series
        .iter()
        .map(|series| {
            let all_zero = partial
                .evaluations
                .get(series.position)
                .map(|evaluation| evaluation.all_zero)
                .unwrap_or_else(|| series_all_zero(series));
            (series.position, all_zero)
        })
        .collect::<HashMap<_, _>>();

    let evaluations = context
        .series
        .iter()
        .map(|series| {
            let summary = partial.evaluations.get(series.position);
            let detail = analytics
                .evaluations
                .iter()
                .find(|evaluation| evaluation.position == series.position);
            AnalysisEvaluation {
                id: detail
                    .map(|evaluation| evaluation.id.clone())
                    .unwrap_or_else(|| format!("eval-{}", series.position)),
                name: series.name.clone(),
                position: series.position,
                partial: ordinal,
                kind: series.kind,
                role: series.role,
                max_score: series.max_score,
                max_score_source: series.max_score_source,
                weight: series.weight,
                weight_basis: context.weight_basis,
                applied: summary.is_some_and(|evaluation| evaluation.applied),
                all_zero: all_zero_by_position
                    .get(&series.position)
                    .copied()
                    .unwrap_or(false),
                evaluated_count: detail
                    .map(|evaluation| evaluation.evaluated_count)
                    .unwrap_or(0),
                coverage: detail.map(|evaluation| evaluation.coverage).unwrap_or(0.0),
            }
        })
        .collect::<Vec<_>>();

    let mut scores = Vec::with_capacity(gradebook.records.len() * context.series.len());
    for record in &gradebook.records {
        for series in &context.series {
            let all_zero = all_zero_by_position
                .get(&series.position)
                .copied()
                .unwrap_or(false);
            let applied = partial
                .evaluations
                .get(series.position)
                .is_some_and(|evaluation| evaluation.applied);
            let (pct, missing_reason) = if all_zero {
                (None, Some(AnalysisMissingReason::AllZero))
            } else if !applied {
                (None, Some(AnalysisMissingReason::NotApplied))
            } else {
                normalize_grade(
                    record.grades.get(series.position),
                    series.max_score,
                    series.max_score_source,
                )
            };

            scores.push(AnalysisScore {
                carnet: record.carnet.clone(),
                evaluation_id: evaluations
                    .get(series.position)
                    .map(|evaluation| evaluation.id.clone())
                    .unwrap_or_else(|| format!("eval-{}", series.position)),
                partial: ordinal,
                pct,
                missing_reason,
            });
        }
    }

    let attendance_by_carnet = attendance
        .map(|attendance| {
            attendance
                .students
                .iter()
                .map(|student| (student.carnet.clone(), student))
                .collect::<HashMap<_, _>>()
        })
        .unwrap_or_default();

    let profiles = partial
        .students
        .iter()
        .map(|student| {
            let consistency = analytics
                .consistency
                .iter()
                .find(|candidate| candidate.carnet == student.carnet);
            let (ordinary_pct, exam_pct) =
                profile_composites(&student.carnet, &scores, &evaluations);
            let context_gap = ordinary_pct
                .zip(exam_pct)
                .map(|(ordinary, exam)| ordinary - exam);
            let attendance_record = attendance_by_carnet.get(&student.carnet);

            (
                student.carnet.clone(),
                AnalysisPartialProfile {
                    np: student.np,
                    np_source: student.np_source,
                    percentile: student.percentile,
                    top: student.top,
                    in_progress: student.in_progress,
                    ordinary_pct,
                    exam_pct,
                    context_gap,
                    mean_pct: consistency.and_then(|value| value.mean_pct),
                    sd_pct: consistency.and_then(|value| value.sd_pct),
                    range_pct: consistency.and_then(|value| value.range_pct),
                    evaluations_used: consistency.map(|value| value.evaluations_used).unwrap_or(0),
                    ordinary_count: consistency.map(|value| value.ordinary_count).unwrap_or(0),
                    coverage: consistency.map(|value| value.coverage).unwrap_or(0.0),
                    consistency_band: consistency
                        .map(|value| value.band)
                        .unwrap_or(ConsistencyBand::Unknown),
                    attendance_pct: attendance_record.and_then(|value| value.pct),
                    attendance_right: attendance_record
                        .map(|value| value.right)
                        .unwrap_or(AttendanceRight::NoData),
                },
            )
        })
        .collect::<HashMap<_, _>>();

    let info = AnalysisPartialInfo {
        ordinal,
        status: analytics.status,
        planned_total: analytics.planned_total,
        evaluated_weight: analytics.evaluated_weight,
        observed_weight: analytics.observed_weight,
        pending_weight: analytics.pending_weight,
        data_status: analytics.data_status,
        weight_basis: analytics.weight_basis,
        has_attendance: attendance.is_some(),
        student_count: partial.students.len(),
    };

    let evidence = Some(build_partial_evidence(
        &analytics,
        &evaluations,
        &scores,
        &profiles,
        context.roster,
    ));

    PartialBuild {
        info: Some(info),
        evaluations,
        scores,
        profiles,
        evidence,
    }
}

fn normalize_grade(
    grade: Option<&GradeValue>,
    max_score: Option<f64>,
    max_source: MaxScoreSource,
) -> (Option<f64>, Option<AnalysisMissingReason>) {
    match grade {
        Some(GradeValue::Fraction { obtained, total }) if *total > 0.0 => {
            let pct = obtained / total * 100.0;
            if !pct.is_finite() || pct < 0.0 || pct > 100.0 {
                (None, Some(AnalysisMissingReason::OutOfRange))
            } else {
                (Some(pct), None)
            }
        }
        Some(GradeValue::Fraction { .. }) => (None, Some(AnalysisMissingReason::NotRecorded)),
        Some(GradeValue::Numeric(value)) => {
            if max_source == MaxScoreSource::Unknown {
                return (None, Some(AnalysisMissingReason::MaxUnknown));
            }
            let Some(max) = max_score.filter(|max| *max > 0.0) else {
                return (None, Some(AnalysisMissingReason::MaxUnknown));
            };
            let pct = value / max * 100.0;
            if !pct.is_finite() || pct < 0.0 || pct > 100.0 {
                (None, Some(AnalysisMissingReason::OutOfRange))
            } else {
                (Some(pct), None)
            }
        }
        Some(GradeValue::Withdrawn) => (None, Some(AnalysisMissingReason::Withdrawn)),
        Some(GradeValue::Absent) => (None, Some(AnalysisMissingReason::Absent)),
        Some(GradeValue::Label(_)) => (None, Some(AnalysisMissingReason::Label)),
        Some(GradeValue::NotRecorded) | None => (None, Some(AnalysisMissingReason::NotRecorded)),
    }
}

fn profile_composites(
    carnet: &str,
    scores: &[AnalysisScore],
    evaluations: &[AnalysisEvaluation],
) -> (Option<f64>, Option<f64>) {
    let mut ordinary_weight = 0.0;
    let mut ordinary_sum = 0.0;
    let mut exam = None;

    for evaluation in evaluations {
        if evaluation.role != EvaluationRole::Instrument || evaluation.all_zero {
            continue;
        }
        let Some(score) = scores
            .iter()
            .find(|score| score.carnet == carnet && score.evaluation_id == evaluation.id)
        else {
            continue;
        };
        let Some(pct) = score.pct else {
            continue;
        };

        match evaluation.kind {
            EvaluationKind::Ordinary => {
                if evaluation.weight > 0.0 {
                    ordinary_sum += evaluation.weight * pct;
                    ordinary_weight += evaluation.weight;
                }
            }
            EvaluationKind::Exam => {
                if exam.is_none() {
                    exam = Some(pct);
                }
            }
        }
    }

    let ordinary = (ordinary_weight > 0.0).then_some(ordinary_sum / ordinary_weight);
    (ordinary, exam)
}

fn series_all_zero(series: &EvaluationSeries) -> bool {
    series.all_zero
}

fn build_partial_evidence(
    analytics: &PartialEvaluationAnalytics,
    evaluations: &[AnalysisEvaluation],
    scores: &[AnalysisScore],
    profiles: &HashMap<String, AnalysisPartialProfile>,
    roster_size: usize,
) -> AnalysisPartialEvidence {
    let coverage_by_evaluation = evaluations
        .iter()
        .map(|evaluation| AnalysisEvaluationCoverage {
            evaluation_id: evaluation.id.clone(),
            evaluated_count: evaluation.evaluated_count,
            coverage: evaluation.coverage,
        })
        .collect();

    let mut missing_by_reason = Vec::new();
    for reason in [
        AnalysisMissingReason::NotRecorded,
        AnalysisMissingReason::Absent,
        AnalysisMissingReason::Withdrawn,
        AnalysisMissingReason::Label,
        AnalysisMissingReason::MaxUnknown,
        AnalysisMissingReason::OutOfRange,
        AnalysisMissingReason::AllZero,
        AnalysisMissingReason::NotApplied,
    ] {
        let count = scores
            .iter()
            .filter(|score| score.missing_reason == Some(reason))
            .count();
        if count > 0 {
            missing_by_reason.push(AnalysisMissingCount { reason, count });
        }
    }

    let mut max_source_counts = Vec::new();
    for source in [
        MaxScoreSource::Fraction,
        MaxScoreSource::Weight,
        MaxScoreSource::Observed,
        MaxScoreSource::Unknown,
    ] {
        let count = evaluations
            .iter()
            .filter(|evaluation| evaluation.max_score_source == source)
            .count();
        if count > 0 {
            max_source_counts.push(AnalysisMaxSourceCount { source, count });
        }
    }

    AnalysisPartialEvidence {
        status: analytics.status,
        data_status: analytics.data_status,
        weight_basis: analytics.weight_basis,
        roster_size,
        coverage_by_evaluation,
        missing_by_reason,
        all_zero_evaluation_ids: evaluations
            .iter()
            .filter(|evaluation| evaluation.all_zero)
            .map(|evaluation| evaluation.id.clone())
            .collect(),
        max_source_counts,
        profiles_with_ordinary: profiles
            .values()
            .filter(|profile| profile.ordinary_pct.is_some())
            .count(),
        profiles_with_context_gap: profiles
            .values()
            .filter(|profile| profile.context_gap.is_some())
            .count(),
    }
}

fn build_attendance(course: &CourseAnalysis) -> Vec<AnalysisAttendance> {
    let mut result = Vec::new();

    for (ordinal, attendance) in [
        (1, course.attendance1.as_ref()),
        (2, course.attendance2.as_ref()),
    ] {
        let Some(attendance) = attendance else {
            continue;
        };
        for student in &attendance.students {
            result.push(AnalysisAttendance {
                carnet: student.carnet.clone(),
                partial: ordinal,
                pct: student.pct,
                official_pct: student.official_pct,
                right: student.right,
                present: student.present,
                absent: student.absent,
                justified: student.justified,
                other: student.other,
                not_recorded: student.not_recorded,
                total_sessions: student.total_sessions,
            });
        }
    }

    result
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::analysis::CourseAnalysis;
    use crate::domain::analytics::PartialEvaluationAnalytics;
    use crate::domain::grades::{
        EvaluationColumn, EvaluationKind, GradeRecord, GradeValue, Gradebook, MaxScoreSource,
    };
    use crate::domain::parsing::ClassMetadata;

    fn evaluation(
        position: usize,
        name: &str,
        kind: EvaluationKind,
        max_score: f64,
    ) -> EvaluationColumn {
        EvaluationColumn {
            name: name.to_string(),
            index: position,
            kind,
            max_score: Some(max_score),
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

    fn fraction(obtained: f64, total: f64) -> GradeValue {
        GradeValue::Fraction { obtained, total }
    }

    fn gradebook() -> Gradebook {
        // Dos evaluaciones ordinarias con notas y una tercera con todo el grupo
        // en 0, más un examen. La evaluación all-zero no debe entrar en el
        // compuesto ordinario ni en la consistencia.
        let evaluations = vec![
            evaluation(0, "Práctica 1", EvaluationKind::Ordinary, 10.0),
            evaluation(1, "Práctica 2", EvaluationKind::Ordinary, 10.0),
            evaluation(2, "Práctica no realizada", EvaluationKind::Ordinary, 10.0),
            evaluation(3, "Examen", EvaluationKind::Exam, 10.0),
        ];
        let records = (1..=5)
            .map(|index| {
                record(
                    &index.to_string(),
                    vec![
                        fraction(8.0, 10.0),
                        fraction(6.0, 10.0),
                        fraction(0.0, 10.0),
                        fraction(5.0, 10.0),
                    ],
                )
            })
            .collect();

        Gradebook {
            metadata: ClassMetadata::default(),
            evaluations,
            aggregates: Vec::new(),
            records,
            warnings: Vec::new(),
        }
    }

    #[test]
    fn dataset_excludes_all_zero_evaluations_from_composites() {
        let gradebook = gradebook();
        let course = CourseAnalysis::build(Some(&gradebook), None, None, None);
        let partial =
            PartialEvaluationAnalytics::build(&gradebook, PartialStatus::Closed, Some(100.0));
        let analytics = ClassAnalytics {
            partial1: Some(partial),
            partial2: None,
            projection: None,
        };

        let dataset = build_analysis_dataset(&course, &analytics, Some(&gradebook), None);

        let all_zero = dataset
            .evaluations
            .iter()
            .find(|evaluation| evaluation.name == "Práctica no realizada")
            .expect("all-zero evaluation");
        assert!(all_zero.all_zero);
        assert!(!all_zero.applied);

        let all_zero_scores = dataset
            .scores
            .iter()
            .filter(|score| score.evaluation_id == all_zero.id)
            .collect::<Vec<_>>();
        assert_eq!(all_zero_scores.len(), 5);
        assert!(all_zero_scores.iter().all(|score| {
            score.pct.is_none() && score.missing_reason == Some(AnalysisMissingReason::AllZero)
        }));

        let profile = dataset
            .profiles
            .iter()
            .find(|profile| profile.carnet == "1")
            .expect("student profile");
        let partial_profile = profile.partial1.as_ref().expect("partial profile");

        // (8/10 * 10 + 6/10 * 10) / 20 = 70. Si la all-zero contara, sería 46.67.
        assert_eq!(partial_profile.ordinary_pct, Some(70.0));
        assert_eq!(partial_profile.exam_pct, Some(50.0));
        assert_eq!(partial_profile.context_gap, Some(20.0));

        let consistency = dataset
            .partials
            .partial1
            .as_ref()
            .and_then(|_| analytics.partial1.as_ref())
            .and_then(|partial| {
                partial
                    .consistency
                    .iter()
                    .find(|student| student.carnet == "1")
            })
            .expect("consistency");
        assert_eq!(consistency.evaluations_used, 2);
        assert_eq!(consistency.ordinary_count, 2);
        assert_eq!(consistency.mean_pct, Some(70.0));

        let evidence = dataset.partial1_evidence();
        assert_eq!(
            evidence.profiles_with_context_gap, 5,
            "todos los estudiantes tienen examen y ordinario"
        );
        assert!(
            evidence
                .all_zero_evaluation_ids
                .iter()
                .any(|id| id == &all_zero.id)
        );
        assert!(
            evidence
                .missing_by_reason
                .iter()
                .any(|item| { item.reason == AnalysisMissingReason::AllZero && item.count == 5 })
        );
    }

    impl AnalysisDataset {
        fn partial1_evidence(&self) -> &AnalysisPartialEvidence {
            self.evidence.partial1.as_ref().expect("partial 1 evidence")
        }
    }
}

fn build_dataset_evidence(
    course: &CourseAnalysis,
    partial1: &PartialBuild,
    partial2: &PartialBuild,
) -> AnalysisDatasetEvidence {
    let p1_carnets = course
        .partial1
        .as_ref()
        .map(|partial| {
            partial
                .students
                .iter()
                .map(|student| student.carnet.as_str())
                .collect::<HashSet<_>>()
        })
        .unwrap_or_default();
    let p2_carnets = course
        .partial2
        .as_ref()
        .map(|partial| {
            partial
                .students
                .iter()
                .map(|student| student.carnet.as_str())
                .collect::<HashSet<_>>()
        })
        .unwrap_or_default();

    AnalysisDatasetEvidence {
        student_count: course.class.student_count,
        partial1: partial1.evidence.clone(),
        partial2: partial2.evidence.clone(),
        roster: AnalysisRosterEvidence {
            partial1: course.class.partial1_students,
            partial2: course.class.partial2_students,
            attendance1: course
                .attendance1
                .as_ref()
                .map(|attendance| attendance.students.len())
                .unwrap_or(0),
            attendance2: course
                .attendance2
                .as_ref()
                .map(|attendance| attendance.students.len())
                .unwrap_or(0),
            only_partial1: p1_carnets.difference(&p2_carnets).count(),
            only_partial2: p2_carnets.difference(&p1_carnets).count(),
        },
    }
}
