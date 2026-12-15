use crate::domain::grades::model::{
    AggregateKind, EvaluationKind, GradeValue, MaxScoreSource, Gradebook,
};

use super::context::{EvaluationContext, EvaluationSeries, clamp_pct, supported_weight_bases};
use super::model::{
    Alignment, Concentration, ConsistencyBand, DataStatus, EvaluationAnalytics, EvaluationRole,
    ExamAnalytics, ExamSource, Interval, IntervalKind, MetricNote, PartialEvaluationAnalytics,
    PartialStatus, StudentConsistency, Validity, WeightBasis,
};
use super::stats::{
    SplitMix64, bootstrap_spearman_ci, kendall_tau_b, mean, percentile_interval, sample_std_dev,
    spearman,
};

const MIN_CONCENTRATION_N: usize = 10;
const MIN_ALIGNMENT_N: usize = 15;
const VALID_ALIGNMENT_N: usize = 25;
const MIN_COVERAGE: f64 = 0.6;
const MIN_OTHER_EVALUATIONS: usize = 3;
const BOOTSTRAP_ITERATIONS: usize = 2_000;
const SHARE_SENSITIVITY_THRESHOLD: f64 = 0.05;
const STABLE_SD: f64 = 10.0;
const MODERATE_SD: f64 = 20.0;
const EPSILON: f64 = 1e-9;

fn is_ordinary(series: &EvaluationSeries) -> bool {
    series.role == EvaluationRole::Instrument && series.kind == EvaluationKind::Ordinary
}

/// Una evaluación ordinaria solo es referencia si tiene datos utilizables.
/// Las evaluaciones con todos los puntajes en 0 se tratan como no realizadas
/// y no deben contaminar consistencia, alineación ni el compuesto ordinario.
fn is_usable_ordinary(series: &EvaluationSeries) -> bool {
    is_ordinary(series) && !series_all_zero(series)
}

fn is_exam(series: &EvaluationSeries) -> bool {
    series.role == EvaluationRole::Instrument && series.kind == EvaluationKind::Exam
}

impl From<&Gradebook> for PartialEvaluationAnalytics {
    fn from(gradebook: &Gradebook) -> Self {
        Self::build(gradebook, PartialStatus::Open, None)
    }
}

impl PartialEvaluationAnalytics {
    pub fn build(
        gradebook: &Gradebook,
        status: PartialStatus,
        planned_total: Option<f64>,
    ) -> Self {
        let context = EvaluationContext::from_gradebook(gradebook);
        let observed_weight = context.observed_weight();
        let pending_weight =
            pending_weight(status, planned_total, observed_weight, context.weight_basis);
        let data_status = data_status(status, planned_total, pending_weight, context.weight_basis);

        let mut evaluations = context
            .series
            .iter()
            .enumerate()
            .map(|(index, series)| build_evaluation(&context, index, series))
            .collect::<Vec<_>>();

        apply_shares(&mut evaluations);
        apply_share_ci(&mut evaluations, &context);
        apply_weight_sensitivity(&mut evaluations, gradebook);
        apply_composition_range(&mut evaluations);
        apply_pending_bounds(&mut evaluations, pending_weight, context.roster);

        if data_status == DataStatus::Unknown {
            add_note_all(&mut evaluations, MetricNote::StructureUnknown);
        }
        let planned_mismatch = planned_total.is_some_and(|planned| {
            observed_weight > planned + EPSILON
                || (status == PartialStatus::Closed && observed_weight + EPSILON < planned)
        });
        if planned_mismatch {
            add_note_all(&mut evaluations, MetricNote::PlannedMismatch);
        }
        apply_data_status(&mut evaluations, data_status);
        let consistency = build_consistency(gradebook, &context, data_status);
        let exam = build_exam(gradebook, &context, &evaluations);
        let evaluated_weight = evaluations
            .iter()
            .filter(|evaluation| evaluation.evaluated_count > 0 && !evaluation.all_zero)
            .map(|evaluation| evaluation.weight)
            .sum();

        Self {
            roster_size: context.roster,
            status,
            planned_total,
            evaluated_weight,
            observed_weight,
            pending_weight,
            data_status,
            weight_basis: context.weight_basis,
            evaluations,
            consistency,
            exam,
        }
    }
}

fn pending_weight(
    status: PartialStatus,
    planned_total: Option<f64>,
    observed_weight: f64,
    weight_basis: WeightBasis,
) -> Option<f64> {
    if status == PartialStatus::Closed {
        return Some(0.0);
    }
    if weight_basis == WeightBasis::Equal {
        return None;
    }
    planned_total.map(|planned| (planned - observed_weight).max(0.0))
}

fn data_status(
    status: PartialStatus,
    planned_total: Option<f64>,
    pending_weight: Option<f64>,
    weight_basis: WeightBasis,
) -> DataStatus {
    if status == PartialStatus::Closed {
        return DataStatus::Complete;
    }
    if weight_basis == WeightBasis::Equal || planned_total.is_none() {
        return DataStatus::Unknown;
    }
    match pending_weight {
        Some(value) if value > EPSILON => DataStatus::Partial,
        Some(_) => DataStatus::Complete,
        None => DataStatus::Unknown,
    }
}

fn build_evaluation(
    context: &EvaluationContext,
    index: usize,
    series: &EvaluationSeries,
) -> EvaluationAnalytics {
    let stats = series_stats(series);
    let concentration = build_concentration(context, series, &stats);
    let alignment = build_alignment(context, index, series);

    EvaluationAnalytics {
        id: format!("eval-{index}"),
        name: series.name.clone(),
        position: series.position,
        kind: series.kind,
        role: series.role,
        weight: series.weight,
        weight_basis: context.weight_basis,
        max_score: series.max_score,
        max_score_source: series.max_score_source,
        evaluated_count: stats.n,
        coverage: stats.coverage,
        all_zero: series_all_zero(series),
        mean_pct: stats.mean_pct,
        deficit_pct: stats.mean_pct.map(|mean| 100.0 - mean),
        concentration,
        alignment,
    }
}

#[derive(Default)]
struct SeriesStats {
    values: Vec<f64>,
    n: usize,
    coverage: f64,
    mean_pct: Option<f64>,
    sd_pct: f64,
    at_max: f64,
    at_min: f64,
}

fn series_stats(series: &EvaluationSeries) -> SeriesStats {
    let values = series
        .pct
        .iter()
        .filter_map(|value| value.map(clamp_pct))
        .collect::<Vec<_>>();
    let n = values.len();
    let roster = series.pct.len();
    let mean_pct = mean(&values);
    let sd_pct = sample_std_dev(&values).unwrap_or(0.0);
    let at_max = if n > 0 {
        values
            .iter()
            .filter(|value| **value >= 100.0 - EPSILON)
            .count() as f64
            / n as f64
    } else {
        0.0
    };
    let at_min = if n > 0 {
        values.iter().filter(|value| **value <= EPSILON).count() as f64 / n as f64
    } else {
        0.0
    };

    SeriesStats {
        values,
        n,
        coverage: if roster > 0 {
            n as f64 / roster as f64
        } else {
            0.0
        },
        mean_pct,
        sd_pct,
        at_max,
        at_min,
    }
}

fn build_concentration(
    context: &EvaluationContext,
    series: &EvaluationSeries,
    stats: &SeriesStats,
) -> Option<Concentration> {
    if series.role == EvaluationRole::Component {
        return None;
    }

    if stats.n == 0 {
        return Some(Concentration {
            lost_points: None,
            loss_per_participant: None,
            roster_loss_contribution: None,
            share: None,
            share_ci: None,
            share_weight_range: None,
            share_composition_range: None,
            share_bounds: None,
            validity: Validity::NotApplicable,
            notes: vec![MetricNote::InsufficientSample],
        });
    }

    let lost_points = series.weight
        * stats
            .values
            .iter()
            .map(|value| 1.0 - value / 100.0)
            .sum::<f64>();
    let loss_per_participant = lost_points / stats.n as f64;
    let roster_loss_contribution = if context.roster > 0 {
        Some(lost_points / context.roster as f64)
    } else {
        None
    };

    let mut notes = Vec::new();
    if stats.n < MIN_CONCENTRATION_N {
        notes.push(MetricNote::InsufficientSample);
    }
    if stats.coverage < MIN_COVERAGE {
        notes.push(MetricNote::LowCoverage);
    }
    match series.max_score_source {
        MaxScoreSource::Observed => notes.push(MetricNote::MaxInferred),
        MaxScoreSource::Unknown => notes.push(MetricNote::MaxUnknown),
        MaxScoreSource::Fraction | MaxScoreSource::Weight => {}
    }
    match context.weight_basis {
        WeightBasis::Equal => notes.push(MetricNote::WeightAssumed),
        WeightBasis::MaxScore => notes.push(MetricNote::WeightFromMaxScore),
        WeightBasis::Official => {}
    }
    if series.heterogeneous_max {
        notes.push(MetricNote::HeterogeneousMax);
    }
    if series.out_of_range > 0 {
        notes.push(MetricNote::OutOfRange);
    }
    if stats.n >= 2 && stats.sd_pct <= EPSILON {
        notes.push(MetricNote::ZeroVariance);
    }
    if stats.at_max >= 0.5 {
        notes.push(MetricNote::Ceiling);
    }
    if stats.at_min >= 0.5 {
        notes.push(MetricNote::Floor);
    }
    let all_zero = series_all_zero(series);
    if all_zero {
        notes.push(MetricNote::AllZero);
    }

    let validity = if stats.n < MIN_CONCENTRATION_N {
        Validity::Insufficient
    } else if stats.coverage < MIN_COVERAGE
        || matches!(
            series.max_score_source,
            MaxScoreSource::Observed | MaxScoreSource::Unknown
        )
        || context.weight_basis == WeightBasis::Equal
        || series.heterogeneous_max
        || all_zero
    {
        Validity::Provisional
    } else {
        Validity::Valid
    };

    Some(Concentration {
        lost_points: Some(lost_points),
        loss_per_participant: Some(loss_per_participant),
        roster_loss_contribution,
        share: None,
        share_ci: None,
        share_weight_range: None,
        share_composition_range: None,
        share_bounds: None,
        validity,
        notes: dedupe(notes),
    })
}

fn build_alignment(
    context: &EvaluationContext,
    index: usize,
    series: &EvaluationSeries,
) -> Option<Alignment> {
    if series.role == EvaluationRole::Component {
        return None;
    }

    let ordinary_count = context
        .series
        .iter()
        .filter(|candidate| is_usable_ordinary(candidate))
        .count();
    let required_ordinary = if is_exam(series) {
        MIN_OTHER_EVALUATIONS
    } else {
        MIN_OTHER_EVALUATIONS + 1
    };
    if ordinary_count < required_ordinary {
        return Some(empty_alignment(
            Validity::NotApplicable,
            vec![MetricNote::TooFewEvaluations],
        ));
    }

    let mut pairs = Vec::new();
    for (student, value) in series.pct.iter().enumerate() {
        let Some(value) = value else {
            continue;
        };
        let x = clamp_pct(*value);
        let mut weighted_sum = 0.0;
        let mut available_weight = 0.0;
        let mut available = 0usize;

        for (other_index, other) in context.series.iter().enumerate() {
            if other_index == index || !is_usable_ordinary(other) {
                continue;
            }
            if let Some(other_value) = other.pct.get(student).and_then(|value| *value) {
                weighted_sum += other.weight * clamp_pct(other_value);
                available_weight += other.weight;
                available += 1;
            }
        }

        if available >= MIN_OTHER_EVALUATIONS && available_weight > EPSILON {
            pairs.push((x, weighted_sum / available_weight));
        }
    }

    let n = pairs.len();
    let coverage = if context.roster > 0 {
        n as f64 / context.roster as f64
    } else {
        0.0
    };
    let x = pairs.iter().map(|pair| pair.0).collect::<Vec<_>>();
    let y = pairs.iter().map(|pair| pair.1).collect::<Vec<_>>();
    let sd_x = sample_std_dev(&x).unwrap_or(0.0);
    let sd_y = sample_std_dev(&y).unwrap_or(0.0);
    let at_max = if n > 0 {
        x.iter().filter(|value| **value >= 100.0 - EPSILON).count() as f64 / n as f64
    } else {
        0.0
    };
    let at_min = if n > 0 {
        x.iter().filter(|value| **value <= EPSILON).count() as f64 / n as f64
    } else {
        0.0
    };

    let rho = spearman(&x, &y);
    let tau_b = kendall_tau_b(&x, &y);
    let interval = bootstrap_spearman_ci(&x, &y, BOOTSTRAP_ITERATIONS);

    let mut notes = Vec::new();
    if n < 2 || sd_x <= EPSILON || sd_y <= EPSILON {
        notes.push(MetricNote::ZeroVariance);
    }
    if n < MIN_ALIGNMENT_N {
        notes.push(MetricNote::InsufficientSample);
    }
    if coverage < MIN_COVERAGE {
        notes.push(MetricNote::LowCoverage);
    }
    match series.max_score_source {
        MaxScoreSource::Observed => notes.push(MetricNote::MaxInferred),
        MaxScoreSource::Unknown => notes.push(MetricNote::MaxUnknown),
        MaxScoreSource::Fraction | MaxScoreSource::Weight => {}
    }
    if context.weight_basis == WeightBasis::Equal {
        notes.push(MetricNote::WeightAssumed);
    }
    if at_max >= 0.5 {
        notes.push(MetricNote::Ceiling);
    }
    if at_min >= 0.5 {
        notes.push(MetricNote::Floor);
    }
    if let Some((low, high)) = interval
        && low <= 0.0
        && high >= 0.0
    {
        notes.push(MetricNote::CiIncludesZero);
    }
    if rho.is_some_and(|value| value < 0.0) {
        notes.push(MetricNote::NegativeAlignment);
    }

    let (loo_range, loo_sign_changes) = leave_one_out_rho(context, index, series);
    if loo_sign_changes {
        notes.push(MetricNote::SensitiveToReference);
    }
    let (missingness_gap, missingness_flagged) = missingness_profile(context, index, series);
    if missingness_flagged {
        notes.push(MetricNote::MissingNotAtRandom);
    }

    let mut validity = if n < 2 || sd_x <= EPSILON || sd_y <= EPSILON || rho.is_none() {
        Validity::NotApplicable
    } else if n < MIN_ALIGNMENT_N {
        Validity::Insufficient
    } else if n < VALID_ALIGNMENT_N
        || coverage < MIN_COVERAGE
        || matches!(
            series.max_score_source,
            MaxScoreSource::Observed | MaxScoreSource::Unknown
        )
        || context.weight_basis == WeightBasis::Equal
    {
        Validity::Provisional
    } else {
        Validity::Valid
    };
    if missingness_flagged && validity == Validity::Valid {
        validity = Validity::Provisional;
    }

    let reference = if context.weight_basis == WeightBasis::Equal {
        "equal_weight_ordinary_evaluations"
    } else {
        "weighted_ordinary_evaluations"
    };

    Some(Alignment {
        rho,
        ci_low: interval.map(|(low, _)| low),
        ci_high: interval.map(|(_, high)| high),
        tau_b,
        loo_range,
        loo_sign_changes,
        missingness_gap,
        missingness_flagged,
        n,
        coverage,
        sd_pct: sd_x,
        at_max_pct: at_max * 100.0,
        at_min_pct: at_min * 100.0,
        reference: reference.to_string(),
        validity,
        notes: dedupe(notes),
    })
}

fn empty_alignment(validity: Validity, notes: Vec<MetricNote>) -> Alignment {
    Alignment {
        rho: None,
        ci_low: None,
        ci_high: None,
        tau_b: None,
        loo_range: None,
        loo_sign_changes: false,
        missingness_gap: None,
        missingness_flagged: false,
        n: 0,
        coverage: 0.0,
        sd_pct: 0.0,
        at_max_pct: 0.0,
        at_min_pct: 0.0,
        reference: "weighted_ordinary_evaluations".to_string(),
        validity,
        notes,
    }
}

fn apply_shares(evaluations: &mut [EvaluationAnalytics]) {
    let total = evaluations
        .iter()
        .filter_map(|evaluation| {
            evaluation
                .concentration
                .as_ref()
                .and_then(|concentration| concentration.roster_loss_contribution)
        })
        .sum::<f64>();

    for evaluation in evaluations {
        let Some(concentration) = evaluation.concentration.as_mut() else {
            continue;
        };
        if concentration.roster_loss_contribution.is_none() {
            continue;
        }
        if total > EPSILON {
            concentration.share = concentration
                .roster_loss_contribution
                .map(|value| value / total);
        } else {
            concentration.share = None;
            concentration.notes.push(MetricNote::NoLoss);
            concentration.notes = dedupe(std::mem::take(&mut concentration.notes));
        }
    }
}

fn build_consistency(
    gradebook: &Gradebook,
    context: &EvaluationContext,
    data_status: DataStatus,
) -> Vec<StudentConsistency> {
    let all_ordinary_indices = context
        .series
        .iter()
        .enumerate()
        .filter(|(_, series)| is_ordinary(series))
        .map(|(index, _)| index)
        .collect::<Vec<_>>();
    let has_all_zero = all_ordinary_indices
        .iter()
        .any(|index| series_all_zero(&context.series[*index]));
    let ordinary_indices = all_ordinary_indices
        .iter()
        .copied()
        .filter(|index| !series_all_zero(&context.series[*index]))
        .collect::<Vec<_>>();
    let ordinary_count = ordinary_indices.len();

    let mut students = gradebook
        .records
        .iter()
        .enumerate()
        .map(|(student_index, record)| {
            let values = ordinary_indices
                .iter()
                .filter_map(|index| {
                    context.series[*index]
                        .pct
                        .get(student_index)
                        .and_then(|value| *value)
                        .map(clamp_pct)
                })
                .collect::<Vec<_>>();
            let used = values.len();
            let coverage = if ordinary_count > 0 {
                used as f64 / ordinary_count as f64
            } else {
                0.0
            };
            let mean_pct = mean(&values);
            let sd_pct = sample_std_dev(&values);
            let range_pct = if values.is_empty() {
                None
            } else {
                let (low, high) = min_max(&values);
                Some(high - low)
            };
            let band = match sd_pct {
                _ if used < 3 => ConsistencyBand::Unknown,
                Some(sd) if sd <= STABLE_SD => ConsistencyBand::Stable,
                Some(sd) if sd <= MODERATE_SD => ConsistencyBand::Moderate,
                Some(_) => ConsistencyBand::Variable,
                None => ConsistencyBand::Unknown,
            };

            let with_value = ordinary_indices
                .iter()
                .filter(|index| {
                    context.series[**index]
                        .pct
                        .get(student_index)
                        .and_then(|value| *value)
                        .is_some()
                })
                .collect::<Vec<_>>();
            let has_inferred_max = with_value.iter().any(|index| {
                context.series[**index].max_score_source == MaxScoreSource::Observed
            });
            let has_unknown_max = with_value.iter().any(|index| {
                context.series[**index].max_score_source == MaxScoreSource::Unknown
            });

            let mut notes = Vec::new();
            if used < 3 {
                notes.push(MetricNote::InsufficientSample);
            }
            if coverage < MIN_COVERAGE {
                notes.push(MetricNote::LowCoverage);
            }
            if has_inferred_max {
                notes.push(MetricNote::MaxInferred);
            }
            if has_unknown_max {
                notes.push(MetricNote::MaxUnknown);
            }
            if used >= 2 && sd_pct.is_some_and(|sd| sd <= EPSILON) {
                notes.push(MetricNote::ZeroVariance);
            }
            if used > 0 {
                let at_max = values
                    .iter()
                    .filter(|value| **value >= 100.0 - EPSILON)
                    .count();
                let at_min = values
                    .iter()
                    .filter(|value| **value <= EPSILON)
                    .count();
                if at_max * 2 >= used {
                    notes.push(MetricNote::Ceiling);
                }
                if at_min * 2 >= used {
                    notes.push(MetricNote::Floor);
                }
            }
            if has_all_zero {
                notes.push(MetricNote::AllZero);
            }
            match data_status {
                DataStatus::Partial => notes.push(MetricNote::PendingEvaluations),
                DataStatus::Unknown => notes.push(MetricNote::StructureUnknown),
                DataStatus::Complete => {}
            }

            let validity = if ordinary_count < 3 || used < 2 {
                Validity::NotApplicable
            } else if used < 3 || coverage < MIN_COVERAGE {
                Validity::Insufficient
            } else if data_status != DataStatus::Complete
                || has_inferred_max
                || has_unknown_max
                || has_all_zero
            {
                Validity::Provisional
            } else {
                Validity::Valid
            };

            StudentConsistency {
                carnet: record.carnet.clone(),
                name: record.name.clone(),
                evaluations_used: used,
                ordinary_count,
                coverage,
                mean_pct,
                sd_pct,
                range_pct,
                sd_percentile: None,
                band,
                validity,
                notes: dedupe(notes),
            }
        })
        .collect::<Vec<_>>();

    let mut deviations = students
        .iter()
        .filter_map(|student| student.sd_pct)
        .collect::<Vec<_>>();
    deviations.sort_by(|left, right| {
        left.partial_cmp(right)
            .unwrap_or(std::cmp::Ordering::Equal)
    });

    let spread = deviations
        .last()
        .zip(deviations.first())
        .map(|(high, low)| high - low)
        .unwrap_or(0.0);
    for student in &mut students {
        student.sd_percentile = if spread <= EPSILON {
            None
        } else {
            student.sd_pct.map(|sd| percentile_rank(&deviations, sd))
        };
    }

    students
}

fn build_exam(
    gradebook: &Gradebook,
    context: &EvaluationContext,
    evaluations: &[EvaluationAnalytics],
) -> Option<ExamAnalytics> {
    let exam_index = context.series.iter().position(is_exam);
    let exa_index = gradebook.aggregate_index(AggregateKind::Exa);
    let exa_weight = exa_index
        .and_then(|index| gradebook.aggregates.get(index))
        .and_then(|column| column.weight_percent)
        .filter(|weight| *weight > 0.0);

    if exam_index.is_none() && exa_weight.is_none() {
        return None;
    }

    let exam_eval = exam_index.and_then(|index| evaluations.get(index));
    let official_values = exa_weight
        .and_then(|_| exa_index.map(|index| aggregate_scores(gradebook, index)))
        .unwrap_or_default();
    let official_mean = mean(&official_values);
    let weight = exa_weight.or_else(|| {
        exam_eval.and_then(|evaluation| {
            (evaluation.weight_basis != WeightBasis::Equal).then_some(evaluation.weight)
        })
    });

    let (mean_pct, evaluated_count, coverage) = match exam_eval {
        Some(evaluation) => (
            evaluation.mean_pct,
            evaluation.evaluated_count,
            evaluation.coverage,
        ),
        None => {
            let values = weight
                .filter(|weight| *weight > 0.0)
                .map(|weight| {
                    official_values
                        .iter()
                        .map(|value| value / weight * 100.0)
                        .collect::<Vec<_>>()
                })
                .unwrap_or_default();
            (
                mean(&values),
                values.len(),
                if context.roster > 0 {
                    values.len() as f64 / context.roster as f64
                } else {
                    0.0
                },
            )
        }
    };

    let ordinary_mean_pct = mean(
        &ordinary_composites(context)
            .into_iter()
            .flatten()
            .collect::<Vec<_>>(),
    );
    let gap_pct = mean_pct
        .zip(ordinary_mean_pct)
        .map(|(exam, ordinary)| exam - ordinary);
    let source = match (exam_index.is_some(), exa_weight.is_some()) {
        (true, true) => ExamSource::Both,
        (true, false) => ExamSource::Evaluation,
        (false, true) => ExamSource::Aggregate,
        (false, false) => return None,
    };
    let association = exam_eval.and_then(|evaluation| evaluation.alignment.clone());

    let mut notes = Vec::new();
    if exam_eval.is_none() {
        notes.push(MetricNote::ExamWithoutInstrument);
    }
    if coverage < MIN_COVERAGE {
        notes.push(MetricNote::LowCoverage);
    }
    if evaluated_count < MIN_CONCENTRATION_N {
        notes.push(MetricNote::InsufficientSample);
    }
    if mean_pct.is_none() && weight.is_none() {
        notes.push(MetricNote::StructureUnknown);
    }
    if exam_eval.is_some_and(|evaluation| evaluation.all_zero) {
        notes.push(MetricNote::AllZero);
    }

    let validity = if exam_eval.is_none() {
        if evaluated_count >= MIN_CONCENTRATION_N && coverage >= MIN_COVERAGE {
            Validity::Provisional
        } else {
            Validity::Insufficient
        }
    } else {
        exam_eval
            .and_then(|evaluation| {
                evaluation
                    .alignment
                    .as_ref()
                    .map(|alignment| alignment.validity)
            })
            .or_else(|| {
                exam_eval.and_then(|evaluation| {
                    evaluation
                        .concentration
                        .as_ref()
                        .map(|concentration| concentration.validity)
                })
            })
            .unwrap_or(Validity::Insufficient)
    };

    Some(ExamAnalytics {
        evaluation_id: exam_eval.map(|evaluation| evaluation.id.clone()),
        source,
        weight,
        official_mean,
        mean_pct,
        evaluated_count,
        coverage,
        ordinary_mean_pct,
        gap_pct,
        association,
        validity,
        notes: dedupe(notes),
    })
}

fn ordinary_composites(context: &EvaluationContext) -> Vec<Option<f64>> {
    (0..context.roster)
        .map(|student| {
            let mut weighted_sum = 0.0;
            let mut available_weight = 0.0;
            for series in &context.series {
                if !is_usable_ordinary(series) {
                    continue;
                }
                if let Some(value) = series.pct.get(student).and_then(|value| *value) {
                    weighted_sum += series.weight * clamp_pct(value);
                    available_weight += series.weight;
                }
            }
            (available_weight > EPSILON).then_some(weighted_sum / available_weight)
        })
        .collect()
}

fn aggregate_scores(gradebook: &Gradebook, index: usize) -> Vec<f64> {
    gradebook
        .records
        .iter()
        .filter_map(|record| {
            record
                .aggregates
                .get(index)
                .and_then(GradeValue::raw_score)
        })
        .collect()
}

fn series_all_zero(series: &EvaluationSeries) -> bool {
    series.all_zero
}

fn percentile_rank(sorted: &[f64], value: f64) -> f64 {
    if sorted.is_empty() {
        return 0.0;
    }
    if sorted.len() == 1 {
        return 100.0;
    }
    let count = sorted.partition_point(|candidate| *candidate <= value);
    if count == 0 {
        0.0
    } else {
        (count - 1) as f64 / (sorted.len() - 1) as f64 * 100.0
    }
}

fn apply_share_ci(evaluations: &mut [EvaluationAnalytics], context: &EvaluationContext) {
    let instrument_indices = context
        .series
        .iter()
        .enumerate()
        .filter(|(_, series)| series.role == EvaluationRole::Instrument)
        .map(|(index, _)| index)
        .collect::<Vec<_>>();

    if instrument_indices.is_empty() {
        return;
    }

    let pct = instrument_indices
        .iter()
        .map(|index| context.series[*index].pct.clone())
        .collect::<Vec<_>>();
    let weights = instrument_indices
        .iter()
        .map(|index| context.series[*index].weight)
        .collect::<Vec<_>>();
    let intervals = bootstrap_shares(&pct, &weights, BOOTSTRAP_ITERATIONS);

    for (position, index) in instrument_indices.iter().enumerate() {
        let Some((low, high)) = intervals.get(position).and_then(|interval| *interval) else {
            continue;
        };
        if let Some(concentration) = evaluations[*index].concentration.as_mut()
            && !matches!(
                concentration.validity,
                Validity::Insufficient | Validity::NotApplicable
            )
        {
            concentration.share_ci = Some(Interval {
                low,
                high,
                level: 0.95,
                kind: IntervalKind::Confidence,
            });
        }
    }
}

fn bootstrap_shares(
    pct: &[Vec<Option<f64>>],
    weights: &[f64],
    iterations: usize,
) -> Vec<Option<(f64, f64)>> {
    if pct.is_empty() || pct.len() != weights.len() {
        return vec![None; pct.len()];
    }
    let roster = pct.iter().map(Vec::len).min().unwrap_or(0);
    if roster == 0 {
        return vec![None; pct.len()];
    }

    let mut rng = SplitMix64(0x51ED_270B_9E37_79B9 ^ roster as u64 ^ pct.len() as u64);
    let mut samples = vec![Vec::with_capacity(iterations); pct.len()];

    for _ in 0..iterations {
        let mut losses = vec![0.0; pct.len()];
        for _ in 0..roster {
            let student = rng.index(roster);
            for (index, values) in pct.iter().enumerate() {
                if let Some(value) = values.get(student).and_then(|value| *value) {
                    losses[index] += weights[index] * (1.0 - clamp_pct(value) / 100.0);
                }
            }
        }
        let total = losses.iter().sum::<f64>();
        if total > EPSILON {
            for (index, loss) in losses.iter().enumerate() {
                samples[index].push(loss / total);
            }
        }
    }

    samples
        .iter_mut()
        .map(|values| percentile_interval(values, 0.95))
        .collect()
}

fn apply_weight_sensitivity(evaluations: &mut [EvaluationAnalytics], gradebook: &Gradebook) {
    let bases = supported_weight_bases(gradebook);
    if bases.len() < 2 {
        return;
    }

    let mut values = vec![Vec::new(); evaluations.len()];
    for basis in bases {
        let context = EvaluationContext::from_gradebook_with_basis(gradebook, basis);
        let shares = shares_for_context(&context);
        for (index, share) in shares.iter().enumerate() {
            if let Some(share) = share
                && index < values.len()
            {
                values[index].push(*share);
            }
        }
    }

    for (index, shares) in values.iter().enumerate() {
        if shares.len() < 2 {
            continue;
        }
        let (low, high) = min_max(shares);
        if let Some(concentration) = evaluations[index].concentration.as_mut() {
            concentration.share_weight_range = Some(Interval {
                low,
                high,
                level: 1.0,
                kind: IntervalKind::Bounds,
            });
            if high - low >= SHARE_SENSITIVITY_THRESHOLD {
                concentration.notes.push(MetricNote::SensitiveToWeights);
                concentration.notes = dedupe(std::mem::take(&mut concentration.notes));
            }
        }
    }
}

fn shares_for_context(context: &EvaluationContext) -> Vec<Option<f64>> {
    let losses = context
        .series
        .iter()
        .map(|series| {
            if series.role == EvaluationRole::Component {
                return None;
            }
            let lost = series.weight
                * series
                    .pct
                    .iter()
                    .filter_map(|value| *value)
                    .map(|value| 1.0 - clamp_pct(value) / 100.0)
                    .sum::<f64>();
            Some(lost)
        })
        .collect::<Vec<_>>();
    let total = losses.iter().filter_map(|loss| *loss).sum::<f64>();

    losses
        .iter()
        .map(|loss| {
            loss.and_then(|loss| {
                if total > EPSILON {
                    Some(loss / total)
                } else {
                    None
                }
            })
        })
        .collect()
}

fn apply_composition_range(evaluations: &mut [EvaluationAnalytics]) {
    let losses = evaluations
        .iter()
        .map(|evaluation| {
            evaluation
                .concentration
                .as_ref()
                .and_then(|concentration| concentration.lost_points)
        })
        .collect::<Vec<_>>();
    let total = losses.iter().filter_map(|loss| *loss).sum::<f64>();
    if total <= EPSILON {
        return;
    }

    for (index, loss) in losses.iter().enumerate() {
        let Some(loss) = loss else {
            continue;
        };
        let mut shares = Vec::new();
        for (other_index, other) in losses.iter().enumerate() {
            if other_index == index {
                continue;
            }
            let Some(other) = other else {
                continue;
            };
            let denominator = total - other;
            if denominator > EPSILON {
                shares.push(loss / denominator);
            }
        }
        if shares.len() < 2 {
            continue;
        }
        let (low, high) = min_max(&shares);
        if let Some(concentration) = evaluations[index].concentration.as_mut() {
            concentration.share_composition_range = Some(Interval {
                low,
                high,
                level: 1.0,
                kind: IntervalKind::Bounds,
            });
            if high - low >= SHARE_SENSITIVITY_THRESHOLD {
                concentration.notes.push(MetricNote::SensitiveToComposition);
                concentration.notes = dedupe(std::mem::take(&mut concentration.notes));
            }
        }
    }
}

fn apply_pending_bounds(
    evaluations: &mut [EvaluationAnalytics],
    pending_weight: Option<f64>,
    roster: usize,
) {
    let Some(pending) = pending_weight else {
        return;
    };
    if pending <= EPSILON {
        return;
    }

    let max_pending_loss = pending * roster as f64;
    let total = evaluations
        .iter()
        .filter_map(|evaluation| {
            evaluation
                .concentration
                .as_ref()
                .and_then(|concentration| concentration.lost_points)
        })
        .sum::<f64>();

    for evaluation in evaluations {
        let Some(concentration) = evaluation.concentration.as_mut() else {
            continue;
        };
        let Some(loss) = concentration.lost_points else {
            continue;
        };
        let low = if total + max_pending_loss > EPSILON {
            loss / (total + max_pending_loss)
        } else {
            0.0
        };
        let high = if total > EPSILON { loss / total } else { 0.0 };
        concentration.share_bounds = Some(Interval {
            low,
            high,
            level: 1.0,
            kind: IntervalKind::Bounds,
        });
        concentration.notes.push(MetricNote::PendingEvaluations);
        concentration.notes = dedupe(std::mem::take(&mut concentration.notes));
    }
}

fn apply_data_status(evaluations: &mut [EvaluationAnalytics], data_status: DataStatus) {
    if data_status == DataStatus::Complete {
        return;
    }
    let note = match data_status {
        DataStatus::Partial => MetricNote::PendingEvaluations,
        DataStatus::Unknown => MetricNote::StructureUnknown,
        DataStatus::Complete => return,
    };

    for evaluation in evaluations {
        if let Some(concentration) = evaluation.concentration.as_mut() {
            if concentration.validity == Validity::Valid {
                concentration.validity = Validity::Provisional;
            }
            concentration.notes.push(note);
            concentration.notes = dedupe(std::mem::take(&mut concentration.notes));
        }
        if let Some(alignment) = evaluation.alignment.as_mut() {
            if alignment.validity == Validity::Valid {
                alignment.validity = Validity::Provisional;
            }
            alignment.notes.push(note);
            alignment.notes = dedupe(std::mem::take(&mut alignment.notes));
        }
    }
}

fn add_note_all(evaluations: &mut [EvaluationAnalytics], note: MetricNote) {
    for evaluation in evaluations {
        if let Some(concentration) = evaluation.concentration.as_mut() {
            concentration.notes.push(note);
            concentration.notes = dedupe(std::mem::take(&mut concentration.notes));
        }
    }
}

fn leave_one_out_rho(
    context: &EvaluationContext,
    index: usize,
    series: &EvaluationSeries,
) -> (Option<Interval>, bool) {
    let others = context
        .series
        .iter()
        .enumerate()
        .filter(|(other_index, other)| *other_index != index && is_usable_ordinary(other))
        .map(|(other_index, _)| other_index)
        .collect::<Vec<_>>();
    if others.len() < 2 {
        return (None, false);
    }

    let mut values = Vec::new();
    for excluded in &others {
        let mut pairs = Vec::new();
        for (student, value) in series.pct.iter().enumerate() {
            let Some(value) = value else {
                continue;
            };
            let mut weighted_sum = 0.0;
            let mut available_weight = 0.0;
            let mut available = 0usize;

            for other_index in &others {
                if other_index == excluded {
                    continue;
                }
                let other = &context.series[*other_index];
                if let Some(other_value) = other.pct.get(student).and_then(|value| *value) {
                    weighted_sum += other.weight * clamp_pct(other_value);
                    available_weight += other.weight;
                    available += 1;
                }
            }

            if available >= MIN_OTHER_EVALUATIONS && available_weight > EPSILON {
                pairs.push((clamp_pct(*value), weighted_sum / available_weight));
            }
        }
        if pairs.len() < MIN_ALIGNMENT_N {
            continue;
        }
        let x = pairs.iter().map(|pair| pair.0).collect::<Vec<_>>();
        let y = pairs.iter().map(|pair| pair.1).collect::<Vec<_>>();
        if let Some(rho) = spearman(&x, &y) {
            values.push(rho);
        }
    }

    if values.len() < 2 {
        return (None, false);
    }
    let (low, high) = min_max(&values);
    let sign_changes = low < 0.0 && high > 0.0;
    (
        Some(Interval {
            low,
            high,
            level: 1.0,
            kind: IntervalKind::Bounds,
        }),
        sign_changes,
    )
}

fn missingness_profile(
    context: &EvaluationContext,
    index: usize,
    series: &EvaluationSeries,
) -> (Option<f64>, bool) {
    let mut with = Vec::new();
    let mut without = Vec::new();

    for (student, value) in series.pct.iter().enumerate() {
        let mut weighted_sum = 0.0;
        let mut available_weight = 0.0;
        let mut available = 0usize;
        for (other_index, other) in context.series.iter().enumerate() {
            if other_index == index || !is_usable_ordinary(other) {
                continue;
            }
            if let Some(other_value) = other.pct.get(student).and_then(|value| *value) {
                weighted_sum += other.weight * clamp_pct(other_value);
                available_weight += other.weight;
                available += 1;
            }
        }
        if available >= MIN_OTHER_EVALUATIONS && available_weight > EPSILON {
            let reference = weighted_sum / available_weight;
            if value.is_some() {
                with.push(reference);
            } else {
                without.push(reference);
            }
        }
    }

    if with.is_empty() || without.is_empty() {
        return (None, false);
    }

    let gap = mean(&without).unwrap_or(0.0) - mean(&with).unwrap_or(0.0);
    let mut all = with;
    all.extend(without);
    let sd = sample_std_dev(&all).unwrap_or(0.0);
    let threshold = (0.5 * sd).max(10.0);
    (Some(gap), gap.abs() > threshold)
}

fn min_max(values: &[f64]) -> (f64, f64) {
    values
        .iter()
        .copied()
        .fold((f64::INFINITY, f64::NEG_INFINITY), |(low, high), value| {
            (low.min(value), high.max(value))
        })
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
    use crate::domain::grades::model::{EvaluationColumn, GradeRecord};
    use crate::domain::parsing::metadata::ClassMetadata;

    fn series(position: usize, pct: Vec<Option<f64>>) -> EvaluationSeries {
        let all_zero = !pct.is_empty() && pct.iter().all(|value| *value == Some(0.0));
        EvaluationSeries {
            position,
            name: format!("Evaluación {position}"),
            kind: EvaluationKind::Ordinary,
            role: EvaluationRole::Instrument,
            max_score: Some(10.0),
            max_score_source: MaxScoreSource::Fraction,
            weight: 10.0,
            pct,
            heterogeneous_max: false,
            out_of_range: 0,
            all_zero,
        }
    }

    #[test]
    fn pending_exam_without_scale_does_not_collapse_registered_points() {
        fn evaluation(
            index: usize,
            name: &str,
            kind: EvaluationKind,
            max_score: Option<f64>,
            source: MaxScoreSource,
        ) -> EvaluationColumn {
            EvaluationColumn {
                name: name.to_string(),
                index,
                kind,
                max_score,
                max_score_source: source,
                weight_percent: None,
            }
        }
        let gradebook = Gradebook {
            metadata: ClassMetadata::default(),
            evaluations: vec![
                evaluation(
                    0,
                    "Proyecto",
                    EvaluationKind::Ordinary,
                    Some(25.0),
                    MaxScoreSource::Fraction,
                ),
                evaluation(
                    1,
                    "Práctica",
                    EvaluationKind::Ordinary,
                    Some(15.0),
                    MaxScoreSource::Fraction,
                ),
                evaluation(
                    2,
                    "Examen",
                    EvaluationKind::Exam,
                    None,
                    MaxScoreSource::Unknown,
                ),
            ],
            aggregates: Vec::new(),
            records: vec![GradeRecord {
                carnet: "1".to_string(),
                name: "Estudiante".to_string(),
                email: None,
                program: None,
                grades: vec![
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
                aggregates: Vec::new(),
            }],
            warnings: Vec::new(),
        };

        let analytics =
            PartialEvaluationAnalytics::build(&gradebook, PartialStatus::Open, Some(100.0));

        assert_eq!(analytics.weight_basis, WeightBasis::MaxScore);
        assert_eq!(analytics.observed_weight, 40.0);
        assert_eq!(analytics.evaluated_weight, 40.0);
        assert_eq!(analytics.pending_weight, Some(60.0));
        assert_eq!(analytics.data_status, DataStatus::Partial);
    }

    #[test]
    fn all_zero_evaluation_is_provisional() {
        let roster = 10;
        let all_zero = series(0, vec![Some(0.0); roster]);
        let context = EvaluationContext {
            roster,
            weight_basis: WeightBasis::MaxScore,
            series: vec![all_zero],
        };
        let stats = series_stats(&context.series[0]);
        let concentration = build_concentration(&context, &context.series[0], &stats).unwrap();
        assert_eq!(concentration.validity, Validity::Provisional);
        assert!(concentration.notes.contains(&MetricNote::AllZero));
    }

    #[test]
    fn percentile_rank_spans_the_distribution() {
        let values = [0.0, 1.0, 2.0];
        assert!((percentile_rank(&values, 0.0) - 0.0).abs() < 1e-9);
        assert!((percentile_rank(&values, 1.0) - 50.0).abs() < 1e-9);
        assert!((percentile_rank(&values, 2.0) - 100.0).abs() < 1e-9);
    }

    #[test]
    fn missing_students_with_lower_reference_are_flagged() {
        let roster = 30;
        let target = series(
            0,
            (0..roster)
                .map(|student| {
                    if student < 20 {
                        Some(50.0 + student as f64)
                    } else {
                        None
                    }
                })
                .collect(),
        );
        let others = (1..=4)
            .map(|position| {
                series(
                    position,
                    (0..roster)
                        .map(|student| {
                            if student < 20 {
                                Some(50.0 + student as f64)
                            } else {
                                Some(20.0)
                            }
                        })
                        .collect(),
                )
            })
            .collect::<Vec<_>>();

        let context = EvaluationContext {
            roster,
            weight_basis: WeightBasis::MaxScore,
            series: std::iter::once(target).chain(others).collect::<Vec<_>>(),
        };

        let (gap, flagged) = missingness_profile(&context, 0, &context.series[0]);
        assert!(gap.unwrap() < -30.0);
        assert!(flagged);
    }
}
