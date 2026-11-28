use serde::{Deserialize, Serialize};

use crate::domain::grades::model::ParseWarning;
use crate::domain::parsing::metadata::ClassMetadata;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AttendanceState {
    Present,
    Absent,
    Justified,
    NotRecorded,
    Other(String),
}

impl AttendanceState {
    pub fn parse(raw: &str) -> Self {
        match raw.trim() {
            "" => AttendanceState::NotRecorded,
            "*" => AttendanceState::Present,
            "x" | "X" => AttendanceState::Absent,
            "?" => AttendanceState::Justified,
            other => AttendanceState::Other(other.to_string()),
        }
    }

    pub fn is_recorded(&self) -> bool {
        !matches!(self, AttendanceState::NotRecorded)
    }

    pub fn is_present(&self) -> bool {
        matches!(self, AttendanceState::Present)
    }

    /// Símbolo compatible con el archivo original.
    pub fn symbol(&self) -> &str {
        match self {
            AttendanceState::Present => "*",
            AttendanceState::Absent => "x",
            AttendanceState::Justified => "?",
            AttendanceState::NotRecorded => "",
            AttendanceState::Other(value) => value,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct AttendanceSession {
    /// Fecha ISO (`YYYY-MM-DD`) cuando el periodo permite inferir el año.
    pub date: Option<String>,
    /// Etiqueta original normalizada, por ejemplo `Sep 08`.
    pub label: String,
    pub position: usize,
    /// true si al menos un estudiante tiene una marca en esta sesión.
    pub held: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct AttendanceRecord {
    pub carnet: String,
    pub name: String,
    pub program: Option<String>,
    pub states: Vec<AttendanceState>,
    pub official_percent: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ParsedAttendance {
    pub metadata: ClassMetadata,
    pub sessions: Vec<AttendanceSession>,
    pub records: Vec<AttendanceRecord>,
    pub warnings: Vec<ParseWarning>,
}

impl ParsedAttendance {
    pub fn student_present(&self, record: &AttendanceRecord) -> usize {
        record
            .states
            .iter()
            .filter(|state| state.is_present())
            .count()
    }

    pub fn student_recorded(&self, record: &AttendanceRecord) -> usize {
        record
            .states
            .iter()
            .filter(|state| state.is_recorded())
            .count()
    }

    pub fn student_percent(&self, record: &AttendanceRecord) -> Option<f64> {
        let recorded = self.student_recorded(record);
        if recorded == 0 {
            return None;
        }
        Some(self.student_present(record) as f64 / recorded as f64 * 100.0)
    }

    pub fn student_counts(&self, record: &AttendanceRecord) -> (usize, usize, usize) {
        let present = record
            .states
            .iter()
            .filter(|state| matches!(state, AttendanceState::Present))
            .count();
        let absent = record
            .states
            .iter()
            .filter(|state| matches!(state, AttendanceState::Absent))
            .count();
        let justified = record
            .states
            .iter()
            .filter(|state| matches!(state, AttendanceState::Justified))
            .count();
        (present, absent, justified)
    }
}

/// Parsea una fecha de encabezado como `Sep 08`, `Set 08` o `Dic 01`.
///
/// Devuelve `(mes, día)`. El año se resuelve con el periodo de la hoja.
pub fn parse_date_header(header: &str) -> Option<(u32, u32)> {
    let normalized = header.split_whitespace().collect::<Vec<_>>().join(" ");
    let mut parts = normalized.split(' ');
    let month = parts.next()?;
    let day = parts.next()?;

    let month = month_number(month)?;
    let day = day.trim_end_matches(['.', ',']).parse::<u32>().ok()?;

    if !(1..=31).contains(&day) {
        return None;
    }

    Some((month, day))
}

fn month_number(value: &str) -> Option<u32> {
    let prefix = value
        .chars()
        .filter(|c| c.is_ascii_alphabetic())
        .take(3)
        .collect::<String>()
        .to_uppercase();

    match prefix.as_str() {
        "ENE" | "JAN" => Some(1),
        "FEB" => Some(2),
        "MAR" => Some(3),
        "ABR" | "APR" => Some(4),
        "MAY" => Some(5),
        "JUN" => Some(6),
        "JUL" => Some(7),
        "AGO" | "AUG" => Some(8),
        "SEP" | "SET" => Some(9),
        "OCT" => Some(10),
        "NOV" => Some(11),
        "DIC" | "DEC" => Some(12),
        _ => None,
    }
}

pub fn iso_date(year: Option<i32>, month: u32, day: u32) -> Option<String> {
    let year = year?;
    Some(format!("{year:04}-{month:02}-{day:02}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_spanish_date_headers() {
        assert_eq!(parse_date_header("Sep\n08"), Some((9, 8)));
        assert_eq!(parse_date_header("Dic 01"), Some((12, 1)));
        assert_eq!(parse_date_header("SET 09"), Some((9, 9)));
        assert_eq!(parse_date_header("Nov\n24\n"), Some((11, 24)));
        assert_eq!(parse_date_header("Práctica 1"), None);
    }

    #[test]
    fn parses_attendance_states() {
        assert_eq!(AttendanceState::parse(" *"), AttendanceState::Present);
        assert_eq!(AttendanceState::parse(" x"), AttendanceState::Absent);
        assert_eq!(AttendanceState::parse(" ?"), AttendanceState::Justified);
        assert_eq!(AttendanceState::parse(""), AttendanceState::NotRecorded);
        assert_eq!(
            AttendanceState::parse(" J"),
            AttendanceState::Other("J".to_string())
        );
    }
}
