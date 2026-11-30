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
