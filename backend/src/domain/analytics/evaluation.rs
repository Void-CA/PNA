use crate::domain::grades::model::{MaxScoreSource, ParsedGradebook};

use super::context::{EvaluationContext, EvaluationSeries, clamp_pct};
use super::model::{
    Alignment, Concentration, EvaluationAnalytics, EvaluationRole, MetricNote,
    PartialEvaluationAnalytics, Validity, WeightBasis,
};
use super::stats::{bootstrap_spearman_ci, kendall_tau_b, mean, sample_std_dev, spearman};

const MIN_CONCENTRATION_N: usize = 10;
const MIN_ALIGNMENT_N: usize = 15;
const VALID_ALIGNMENT_N: usize = 25;
const MIN_COVERAGE: f64 = 0.6;
const MIN_OTHER_EVALUATIONS: usize = 3;
const BOOTSTRAP_ITERATIONS: usize = 2_000;
const EPSILON: f64 = 1e-9;

impl From<&ParsedGradebook> for PartialEvaluationAnalytics {
    fn from(gradebook: &ParsedGradebook) -> Self {
        let context = EvaluationContext::from_gradebook(gradebook);
        let mut evaluations = context
            .series
            .iter()
            .enumerate()
            .map(|(index, series)| build_evaluation(&context, index, series))
            .collect::<Vec<_>>();

        apply_shares(&mut evaluations);

        Self {
            roster_size: context.roster,
            weight_basis: context.weight_basis,
            evaluations,
        }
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
        role: series.role,
        weight: series.weight,
        weight_basis: context.weight_basis,
        max_score: series.max_score,
        max_score_source: series.max_score_source,
        evaluated_count: stats.n,
        coverage: stats.coverage,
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

    let validity = if stats.n < MIN_CONCENTRATION_N {
        Validity::Insufficient
    } else if stats.coverage < MIN_COVERAGE
        || matches!(
            series.max_score_source,
            MaxScoreSource::Observed | MaxScoreSource::Unknown
        )
        || context.weight_basis == WeightBasis::Equal
        || series.heterogeneous_max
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

    let instrument_count = context
        .series
        .iter()
        .filter(|candidate| candidate.role == EvaluationRole::Instrument)
        .count();
    if instrument_count < MIN_OTHER_EVALUATIONS + 1 {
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
            if other_index == index || other.role != EvaluationRole::Instrument {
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

    let validity = if n < 2 || sd_x <= EPSILON || sd_y <= EPSILON || rho.is_none() {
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

    let reference = if context.weight_basis == WeightBasis::Equal {
        "equal_weight_other_evaluations"
    } else {
        "weighted_other_evaluations"
    };

    Some(Alignment {
        rho,
        ci_low: interval.map(|(low, _)| low),
        ci_high: interval.map(|(_, high)| high),
        tau_b,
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
        n: 0,
        coverage: 0.0,
        sd_pct: 0.0,
        at_max_pct: 0.0,
        at_min_pct: 0.0,
        reference: "weighted_other_evaluations".to_string(),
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

fn dedupe(notes: Vec<MetricNote>) -> Vec<MetricNote> {
    let mut result = Vec::with_capacity(notes.len());
    for note in notes {
        if !result.contains(&note) {
            result.push(note);
        }
    }
    result
}
