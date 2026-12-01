use crate::domain::grades::model::{
    AggregateKind, EvaluationKind, GradeValue, MaxScoreSource,
};
use crate::domain::parsing::sheet::normalize_header;

#[derive(Debug, Clone)]
pub(super) struct EvaluationCandidate {
    pub(super) index: usize,
    pub(super) name: String,
    pub(super) kind: EvaluationKind,
    pub(super) weight_percent: Option<f64>,
}

/// Convención de la fuente académica: la columna cuyo encabezado menciona
/// «examen» representa el instrumento de examen. Es la única heurística de
/// nombre y vive en el adaptador de importación; el dominio solo consume la
/// identidad resultante.
pub(super) fn is_exam_header(header: &str) -> bool {
    normalize_header(header).contains("EXAMEN")
}

pub(super) fn is_key_header(header: &str) -> bool {
    matches!(
        normalize_header(header).as_str(),
        "CARNET"
            | "ALUMNO"
            | "NOMBRE"
            | "ESTUDIANTE"
            | "CORREO"
            | "EMAIL"
            | "E-MAIL"
            | "CORREO ELECTRONICO"
            | "#"
            | "NO."
            | "N°"
            | "NUM"
            | "N"
            | "%"
            | "PORCENTAJE"
    )
}

pub(super) fn aggregate_kind(header: &str) -> Option<AggregateKind> {
    let compact = normalize_header(header).replace(' ', "");
    if compact.starts_with("ACU[") {
        Some(AggregateKind::Acu)
    } else if compact.starts_with("EXA[") {
        Some(AggregateKind::Exa)
    } else if compact == "NP" || compact.starts_with("NP[") {
        Some(AggregateKind::Np)
    } else if compact.starts_with("NOTAFINAL") {
        Some(AggregateKind::Final)
    } else {
        None
    }
}

pub(super) fn is_cec_header(header: &str) -> bool {
    normalize_header(header)
        .replace(' ', "")
        .starts_with("CEC[")
}

pub fn parse_weight_percent(header: &str) -> Option<f64> {
    let compact = normalize_header(header).replace(' ', "");
    let open = compact.find('[')?;
    let close = compact[open..].find(']')? + open;
    let value = compact[open + 1..close].trim_end_matches('%');
    value.parse::<f64>().ok()
}

pub(super) fn infer_max_score(
    values: &[GradeValue],
    weight_percent: Option<f64>,
    name: &str,
    exa_weight: Option<f64>,
) -> (Option<f64>, MaxScoreSource) {
    let totals: Vec<f64> = values
        .iter()
        .filter_map(|value| match value {
            GradeValue::Fraction { total, .. } if *total > 0.0 => Some(*total),
            _ => None,
        })
        .collect();

    if !totals.is_empty() {
        let mut best = (0.0_f64, 0_usize);
        for total in &totals {
            let count = totals
                .iter()
                .filter(|candidate| *candidate == total)
                .count();
            if count > best.1 || (count == best.1 && *total > best.0) {
                best = (*total, count);
            }
        }
        return (Some(best.0), MaxScoreSource::Fraction);
    }

    if let Some(weight) = weight_percent {
        return (Some(weight), MaxScoreSource::Weight);
    }

    if normalize_header(name).starts_with("EXAMEN")
        && let Some(weight) = exa_weight.filter(|weight| *weight > 0.0)
    {
        return (Some(weight), MaxScoreSource::Weight);
    }

    let observed =
        values
            .iter()
            .filter_map(GradeValue::raw_score)
            .fold(None, |max, value| match max {
                Some(current) if current >= value => Some(current),
                _ => Some(value),
            });

    match observed {
        Some(value) if value > 0.0 => (Some(value), MaxScoreSource::Observed),
        _ => (None, MaxScoreSource::Unknown),
    }
}
