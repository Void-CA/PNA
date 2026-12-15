use crate::domain::grades::model::{
    EvaluationColumn, EvaluationKind, GradeValue, MaxScoreSource, Gradebook,
};
use crate::domain::grades::rules::evaluation_likely_not_applied;
use crate::domain::parsing::sheet::normalize_header;

use super::model::{EvaluationRole, WeightBasis};

const EPSILON: f64 = 1e-9;

pub(crate) struct EvaluationSeries {
    pub position: usize,
    pub name: String,
    pub kind: EvaluationKind,
    pub role: EvaluationRole,
    pub max_score: Option<f64>,
    pub max_score_source: MaxScoreSource,
    pub weight: f64,
    /// Porcentaje obtenido por estudiante, alineado con `records`. `None`
    /// significa que no hay una puntuación numérica utilizable.
    pub pct: Vec<Option<f64>>,
    pub heterogeneous_max: bool,
    pub out_of_range: usize,
    /// Todos los puntajes numéricos son 0. Se calcula con los valores crudos,
    /// no con los porcentajes, para no perder la señal cuando el máximo es
    /// desconocido.
    pub all_zero: bool,
}

pub(crate) struct EvaluationContext {
    pub roster: usize,
    pub weight_basis: WeightBasis,
    pub series: Vec<EvaluationSeries>,
}

impl EvaluationContext {
    pub fn from_gradebook(gradebook: &Gradebook) -> Self {
        let weight_basis = detected_weight_basis(gradebook);
        Self::from_gradebook_with_basis(gradebook, weight_basis)
    }

    pub fn from_gradebook_with_basis(
        gradebook: &Gradebook,
        weight_basis: WeightBasis,
    ) -> Self {
        let roster = gradebook.records.len();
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

    /// Puntos declarados por el archivo, incluyendo componentes como CEC.
    /// La concentración sigue excluyendo componentes, pero el denominador del
    /// parcial sí debe incluirlos para compararlo con el total planificado.
    pub fn observed_weight(&self) -> f64 {
        self.series.iter().map(|series| series.weight).sum()
    }
}

pub(crate) fn detected_weight_basis(gradebook: &Gradebook) -> WeightBasis {
    let instruments = scale_instruments(gradebook);

    if !instruments.is_empty()
        && instruments
            .iter()
            .all(|(_, evaluation)| evaluation.weight_percent.is_some_and(|weight| weight > 0.0))
    {
        WeightBasis::Official
    } else if !instruments.is_empty()
        && instruments
            .iter()
            .all(|(_, evaluation)| evaluation.max_score.is_some_and(|max| max > 0.0))
    {
        WeightBasis::MaxScore
    } else {
        WeightBasis::Equal
    }
}

/// Evaluaciones que definen la escala del parcial.
///
/// Excluye los componentes (CEC) y, cuando ya hay datos, las evaluaciones sin
/// registrar. Un examen todavía en blanco no debe degradar toda la escala a
/// pesos iguales: eso convertía el parcial en `2/100` cuando solo había dos
/// evaluaciones con notas.
fn scale_instruments(gradebook: &Gradebook) -> Vec<(usize, &EvaluationColumn)> {
    let instruments = gradebook
        .evaluations
        .iter()
        .enumerate()
        .filter(|(_, evaluation)| !is_cec(&evaluation.name))
        .collect::<Vec<_>>();

    let active = instruments
        .iter()
        .copied()
        .filter(|(index, evaluation)| {
            instrument_has_scores(gradebook, *index, evaluation.max_score)
        })
        .collect::<Vec<_>>();

    if active.is_empty() {
        instruments
    } else {
        active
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

    // Un examen con todas las celdas en 0 y sin máximo conocido se trata como
    // todavía no aplicado; una evaluación all-zero con máximo sí define escala.
    has_positive || (has_value && max_score.is_some_and(|max| max > 0.0))
}

/// Escalas plausibles para el mismo conjunto de evaluaciones.
///
/// La escala igual no se compara con una escala de puntos: es el último
/// recurso cuando no hay ni pesos oficiales ni máximos. Comparar `MaxScore`
/// contra `Equal` no aporta información sobre la ponderación real.
pub(crate) fn supported_weight_bases(gradebook: &Gradebook) -> Vec<WeightBasis> {
    let instruments = scale_instruments(gradebook);

    let official = !instruments.is_empty()
        && instruments
            .iter()
            .all(|(_, evaluation)| evaluation.weight_percent.is_some_and(|weight| weight > 0.0));
    let max_score = !instruments.is_empty()
        && instruments
            .iter()
            .all(|(_, evaluation)| evaluation.max_score.is_some_and(|max| max > 0.0));

    match (official, max_score) {
        (true, true) => vec![WeightBasis::Official, WeightBasis::MaxScore],
        (true, false) => vec![WeightBasis::Official],
        (false, true) => vec![WeightBasis::MaxScore],
        (false, false) => vec![WeightBasis::Equal],
    }
}

fn build_series(
    position: usize,
    evaluation: &EvaluationColumn,
    gradebook: &Gradebook,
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
    .unwrap_or(if weight_basis == WeightBasis::Equal {
        1.0
    } else {
        // Una evaluación sin escala ni peso todavía no aporta puntos
        // declarados; asignarle 1.0 inventaría un total distinto de 100.
        0.0
    });

    let mut pct = Vec::with_capacity(roster);
    let mut heterogeneous_max = false;
    let mut out_of_range = 0;
    let raw_scores = gradebook
        .records
        .iter()
        .filter_map(|record| record.grades.get(position))
        .filter_map(GradeValue::raw_score)
        .collect::<Vec<_>>();
    let all_zero = evaluation_likely_not_applied(&raw_scores, roster);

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
        kind: evaluation.kind,
        role,
        max_score: evaluation.max_score,
        max_score_source: evaluation.max_score_source,
        weight,
        pct,
        heterogeneous_max,
        out_of_range,
        all_zero,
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
            kind: EvaluationKind::Ordinary,
            max_score,
            max_score_source: if max_score.is_some() {
                MaxScoreSource::Fraction
            } else {
                MaxScoreSource::Unknown
            },
            weight_percent,
        }
    }

    fn gradebook(evaluations: Vec<EvaluationColumn>) -> Gradebook {
        let grades = evaluations
            .iter()
            .map(|_| GradeValue::Fraction {
                obtained: 8.0,
                total: 10.0,
            })
            .collect();
        Gradebook {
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
    fn pending_exam_without_scale_keeps_max_score_weights() {
        let mut exam = evaluation("Examen", None, None);
        exam.kind = EvaluationKind::Exam;
        let gradebook = gradebook_with_grades(
            vec![
                evaluation("Proyecto", Some(25.0), None),
                evaluation("Práctica", Some(15.0), None),
                exam,
            ],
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
        );

        let context = EvaluationContext::from_gradebook(&gradebook);
        assert_eq!(context.weight_basis, WeightBasis::MaxScore);
        assert_eq!(context.series[0].weight, 25.0);
        assert_eq!(context.series[1].weight, 15.0);
        assert_eq!(context.series[2].weight, 0.0);
        assert_eq!(context.observed_weight(), 40.0);
        assert_eq!(
            supported_weight_bases(&gradebook),
            vec![WeightBasis::MaxScore]
        );
    }

    fn gradebook_with_grades(
        evaluations: Vec<EvaluationColumn>,
        grades: Vec<GradeValue>,
    ) -> Gradebook {
        Gradebook {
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
    fn official_and_max_are_compared_only_when_both_exist() {
        let both = gradebook(vec![
            evaluation("Práctica", Some(10.0), Some(20.0)),
            evaluation("Examen", Some(30.0), Some(80.0)),
        ]);
        assert_eq!(
            supported_weight_bases(&both),
            vec![WeightBasis::Official, WeightBasis::MaxScore]
        );

        let max_only = gradebook(vec![
            evaluation("Práctica", Some(10.0), None),
            evaluation("Examen", Some(30.0), None),
        ]);
        assert_eq!(
            supported_weight_bases(&max_only),
            vec![WeightBasis::MaxScore]
        );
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
