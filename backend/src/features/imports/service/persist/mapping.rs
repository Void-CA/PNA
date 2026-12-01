use crate::domain::{
    AggregateKind, EvaluationKind, GradeRecord, GradeValue, MaxScoreSource, ParsedGradebook,
};

pub(super) fn evaluation_kind_to_db(kind: EvaluationKind) -> &'static str {
    match kind {
        EvaluationKind::Ordinary => "ordinary",
        EvaluationKind::Exam => "exam",
    }
}

pub(super) fn max_score_source_to_db(source: MaxScoreSource) -> &'static str {
    match source {
        MaxScoreSource::Fraction => "fraction",
        MaxScoreSource::Weight => "weight",
        MaxScoreSource::Observed => "observed",
        MaxScoreSource::Unknown => "unknown",
    }
}

pub(super) fn aggregate_kind_to_db(kind: AggregateKind) -> &'static str {
    match kind {
        AggregateKind::Acu => "acu",
        AggregateKind::Cec => "cec",
        AggregateKind::Exa => "exa",
        AggregateKind::Np => "np",
        AggregateKind::Final => "final",
        AggregateKind::Other => "other",
    }
}

pub(super) fn grade_to_columns(
    grade: &GradeValue,
) -> (
    String,
    Option<f64>,
    Option<f64>,
    Option<f64>,
    Option<String>,
) {
    match grade {
        GradeValue::Numeric(value) => ("numeric".to_string(), Some(*value), None, None, None),
        GradeValue::Fraction { obtained, total } => (
            "fraction".to_string(),
            None,
            Some(*obtained),
            Some(*total),
            None,
        ),
        GradeValue::Withdrawn => ("withdrawn".to_string(), None, None, None, None),
        GradeValue::Absent => ("absent".to_string(), None, None, None, None),
        GradeValue::NotRecorded => ("not_recorded".to_string(), None, None, None, None),
        GradeValue::Label(label) => ("label".to_string(), None, None, None, Some(label.clone())),
    }
}

pub(super) fn aggregate_value(
    gradebook: &ParsedGradebook,
    record: &GradeRecord,
    kind: AggregateKind,
) -> Option<f64> {
    let index = gradebook.aggregate_index(kind)?;
    record.aggregates.get(index).and_then(GradeValue::raw_score)
}

pub(super) fn cec_value(gradebook: &ParsedGradebook, record: &GradeRecord) -> Option<f64> {
    let position = gradebook
        .evaluations
        .iter()
        .position(|evaluation| evaluation.name == "Evaluación Docente")?;
    record.grades.get(position).and_then(GradeValue::raw_score)
}
