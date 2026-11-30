use crate::domain::grades::model::{EvaluationColumn, GradeValue, MaxScoreSource, ParsedGradebook};
use crate::domain::parsing::sheet::normalize_header;

use super::model::{EvaluationRole, WeightBasis};

const EPSILON: f64 = 1e-9;

pub(crate) struct EvaluationSeries {
    pub position: usize,
    pub name: String,
    pub role: EvaluationRole,
    pub max_score: Option<f64>,
    pub max_score_source: MaxScoreSource,
    pub weight: f64,
    /// Porcentaje obtenido por estudiante, alineado con `records`. `None`
    /// significa que no hay una puntuación numérica utilizable.
    pub pct: Vec<Option<f64>>,
    pub heterogeneous_max: bool,
    pub out_of_range: usize,
}

pub(crate) struct EvaluationContext {
    pub roster: usize,
    pub weight_basis: WeightBasis,
    pub series: Vec<EvaluationSeries>,
}

impl EvaluationContext {
    pub fn from_gradebook(gradebook: &ParsedGradebook) -> Self {
        let roster = gradebook.records.len();
        let instruments = gradebook
            .evaluations
            .iter()
            .filter(|evaluation| !is_cec(&evaluation.name))
            .collect::<Vec<_>>();

        let weight_basis = if !instruments.is_empty()
            && instruments
                .iter()
                .all(|evaluation| evaluation.weight_percent.is_some_and(|weight| weight > 0.0))
        {
            WeightBasis::Official
        } else if !instruments.is_empty()
            && instruments
                .iter()
                .all(|evaluation| evaluation.max_score.is_some_and(|max| max > 0.0))
        {
            WeightBasis::MaxScore
        } else {
            WeightBasis::Equal
        };

        let series = gradebook
            .evaluations
            .iter()
            .enumerate()
            .map(|(position, evaluation)| {
                build_series(position, evaluation, gradebook, roster, weight_basis)
            })
            .collect();

        Self {
            roster,
            weight_basis,
            series,
        }
    }
}

fn build_series(
    position: usize,
    evaluation: &EvaluationColumn,
    gradebook: &ParsedGradebook,
    roster: usize,
    weight_basis: WeightBasis,
) -> EvaluationSeries {
    let role = if is_cec(&evaluation.name) {
        EvaluationRole::Component
    } else {
        EvaluationRole::Instrument
    };
    let weight = match weight_basis {
        WeightBasis::Official => evaluation.weight_percent.filter(|w| *w > 0.0),
        WeightBasis::MaxScore => evaluation.max_score.filter(|m| *m > 0.0),
        WeightBasis::Equal => None,
    }
    .unwrap_or(1.0);

    let mut pct = Vec::with_capacity(roster);
    let mut heterogeneous_max = false;
    let mut out_of_range = 0;

    for record in &gradebook.records {
        let grade = record.grades.get(position);
        let (value, out) = score_pct(grade, evaluation.max_score);
        if out {
            out_of_range += 1;
        }
        if let (Some(GradeValue::Fraction { total, .. }), Some(max)) = (grade, evaluation.max_score)
            && (total - max).abs() > EPSILON
        {
            heterogeneous_max = true;
        }
        pct.push(value);
    }

    EvaluationSeries {
        position,
        name: evaluation.name.clone(),
        role,
        max_score: evaluation.max_score,
        max_score_source: evaluation.max_score_source,
        weight,
        pct,
        heterogeneous_max,
        out_of_range,
    }
}

fn score_pct(grade: Option<&GradeValue>, max_score: Option<f64>) -> (Option<f64>, bool) {
    match grade {
        Some(GradeValue::Fraction { obtained, total }) if *total > 0.0 => {
            let value = obtained / total * 100.0;
            (Some(value), value < -EPSILON || value > 100.0 + EPSILON)
        }
        Some(GradeValue::Numeric(value)) => {
            let Some(max) = max_score.filter(|max| *max > 0.0) else {
                return (None, false);
            };
            let value = value / max * 100.0;
            (Some(value), value < -EPSILON || value > 100.0 + EPSILON)
        }
        _ => (None, false),
    }
}

pub(crate) fn is_cec(name: &str) -> bool {
    let compact = normalize_header(name).replace(' ', "");
    compact == "CEC" || compact.starts_with("CEC[") || compact.contains("DOCENTE")
}

pub(crate) fn clamp_pct(value: f64) -> f64 {
    value.clamp(0.0, 100.0)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::grades::model::GradeRecord;
    use crate::domain::parsing::metadata::ClassMetadata;

    fn evaluation(
        name: &str,
        max_score: Option<f64>,
        weight_percent: Option<f64>,
    ) -> EvaluationColumn {
        EvaluationColumn {
            name: name.to_string(),
            index: 0,
            max_score,
            max_score_source: if max_score.is_some() {
                MaxScoreSource::Fraction
            } else {
                MaxScoreSource::Unknown
            },
            weight_percent,
        }
    }

    fn gradebook(evaluations: Vec<EvaluationColumn>) -> ParsedGradebook {
        let grades = evaluations
            .iter()
            .map(|_| GradeValue::Fraction {
                obtained: 8.0,
                total: 10.0,
            })
            .collect();
        ParsedGradebook {
            metadata: ClassMetadata::default(),
            evaluations,
            aggregates: Vec::new(),
            records: vec![GradeRecord {
                carnet: "1".to_string(),
                name: "Estudiante".to_string(),
                email: None,
                program: None,
                grades,
                aggregates: Vec::new(),
            }],
            warnings: Vec::new(),
        }
    }

    #[test]
    fn official_weights_take_precedence() {
        let context = EvaluationContext::from_gradebook(&gradebook(vec![
            evaluation("Práctica", Some(10.0), Some(60.0)),
            evaluation("Examen", Some(20.0), Some(40.0)),
        ]));
        assert_eq!(context.weight_basis, WeightBasis::Official);
        assert_eq!(context.series[0].weight, 60.0);
        assert_eq!(context.series[1].weight, 40.0);
    }

    #[test]
    fn mixed_weights_fall_back_to_max_scores() {
        let context = EvaluationContext::from_gradebook(&gradebook(vec![
            evaluation("Práctica", Some(10.0), Some(60.0)),
            evaluation("Examen", Some(20.0), None),
        ]));
        assert_eq!(context.weight_basis, WeightBasis::MaxScore);
        assert_eq!(context.series[0].weight, 10.0);
        assert_eq!(context.series[1].weight, 20.0);
    }

    #[test]
    fn missing_scale_falls_back_to_equal_weights() {
        let context = EvaluationContext::from_gradebook(&gradebook(vec![
            evaluation("Práctica", None, None),
            evaluation("Examen", None, None),
        ]));
        assert_eq!(context.weight_basis, WeightBasis::Equal);
        assert_eq!(context.series[0].weight, 1.0);
        assert_eq!(context.series[1].weight, 1.0);
    }

    #[test]
    fn cec_is_a_component_and_does_not_drive_the_scale() {
        let context = EvaluationContext::from_gradebook(&gradebook(vec![
            evaluation("Práctica", Some(10.0), None),
            evaluation("CEC[10%]", Some(10.0), Some(10.0)),
        ]));
        assert_eq!(context.weight_basis, WeightBasis::MaxScore);
        assert_eq!(context.series[0].role, EvaluationRole::Instrument);
        assert_eq!(context.series[1].role, EvaluationRole::Component);
    }
}
