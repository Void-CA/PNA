use serde::{Deserialize, Serialize};

use crate::attendance::looks_like_attendance_sheet;
use crate::error::EngineError;
use crate::models::gradebook::ParseWarning;
use crate::models::metadata::ClassMetadata;
use crate::models::{ParsedAttendance, ParsedGradebook};
use crate::sheet::read_sheet;

pub use crate::attendance::parse_attendance as parse_attendance_bytes;
pub use crate::grades::parse_gradebook as parse_gradebook_bytes;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum SheetKind {
    Grades,
    Attendance,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParsedSheet {
    pub kind: SheetKind,
    pub metadata: ClassMetadata,
    pub gradebook: Option<ParsedGradebook>,
    pub attendance: Option<ParsedAttendance>,
    pub warnings: Vec<ParseWarning>,
}

/// Detecta el tipo de archivo y lo parsea en una sola pasada.
pub fn detect_and_parse(bytes: &[u8]) -> Result<ParsedSheet, EngineError> {
    let sheet = read_sheet(bytes)?;

    if looks_like_attendance_sheet(&sheet) {
        let attendance = crate::attendance::parse_attendance_sheet(&sheet)?;
        return Ok(ParsedSheet {
            kind: SheetKind::Attendance,
            metadata: attendance.metadata.clone(),
            gradebook: None,
            warnings: attendance.warnings.clone(),
            attendance: Some(attendance),
        });
    }

    let gradebook = crate::grades::parse_gradebook_sheet(&sheet)?;
    Ok(ParsedSheet {
        kind: SheetKind::Grades,
        metadata: gradebook.metadata.clone(),
        warnings: gradebook.warnings.clone(),
        gradebook: Some(gradebook),
        attendance: None,
    })
}

pub fn parse_gradebook(bytes: &[u8]) -> Result<ParsedGradebook, EngineError> {
    crate::grades::parse_gradebook(bytes)
}

pub fn parse_attendance(bytes: &[u8]) -> Result<ParsedAttendance, EngineError> {
    crate::attendance::parse_attendance(bytes)
}
