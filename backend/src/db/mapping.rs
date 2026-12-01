use crate::domain::{AggregateKind, AttendanceState, EvaluationKind, MaxScoreSource};

pub fn state_to_db(state: &AttendanceState) -> &str {
    match state {
        AttendanceState::Present => "present",
        AttendanceState::Absent => "absent",
        AttendanceState::Justified => "justified",
        AttendanceState::NotRecorded => "not_recorded",
        AttendanceState::Other(value) => value,
    }
}

pub fn state_from_db(value: &str) -> AttendanceState {
    match value {
        "present" => AttendanceState::Present,
        "absent" => AttendanceState::Absent,
        "justified" => AttendanceState::Justified,
        "not_recorded" => AttendanceState::NotRecorded,
        other => AttendanceState::Other(other.to_string()),
    }
}

pub fn parse_max_score_source(value: &str) -> MaxScoreSource {
    match value {
        "fraction" => MaxScoreSource::Fraction,
        "weight" => MaxScoreSource::Weight,
        "observed" => MaxScoreSource::Observed,
        _ => MaxScoreSource::Unknown,
    }
}

pub fn parse_evaluation_kind(value: &str) -> EvaluationKind {
    match value {
        "exam" => EvaluationKind::Exam,
        _ => EvaluationKind::Ordinary,
    }
}

pub fn parse_aggregate_kind(value: &str) -> AggregateKind {
    match value {
        "acu" => AggregateKind::Acu,
        "cec" => AggregateKind::Cec,
        "exa" => AggregateKind::Exa,
        "np" => AggregateKind::Np,
        "final" => AggregateKind::Final,
        _ => AggregateKind::Other,
    }
}

pub fn looks_like_iso_date(value: &str) -> bool {
    value.len() == 10
        && value.as_bytes().get(4) == Some(&b'-')
        && value.as_bytes().get(7) == Some(&b'-')
}
