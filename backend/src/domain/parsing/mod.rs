use serde::{Deserialize, Serialize};

pub mod metadata;
pub mod sheet;

pub use metadata::{ClassMetadata, parse_metadata};

use crate::domain::attendance::model::ParsedAttendance;
use crate::domain::attendance::parser::looks_like_attendance_sheet;
use crate::domain::error::EngineError;
use crate::domain::grades::model::ParseWarning;
use crate::domain::grades::model::ParsedGradebook;
use crate::domain::parsing::sheet::read_sheet;

pub use crate::domain::attendance::parser::parse_attendance as parse_attendance_bytes;
pub use crate::domain::grades::parser::parse_gradebook as parse_gradebook_bytes;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum SheetKind {
    Grades,
    Attendance,
}

/// Resultado del parseo de un archivo. El tipo de hoja y su contenido viajan
/// juntos, de modo que no exista un estado con `kind` y contenido incompatibles.
#[derive(Debug, Clone)]
pub enum ParsedSheet {
    Grades(ParsedGradebook),
    Attendance(ParsedAttendance),
}

impl ParsedSheet {
    pub fn kind(&self) -> SheetKind {
        match self {
            ParsedSheet::Grades(_) => SheetKind::Grades,
            ParsedSheet::Attendance(_) => SheetKind::Attendance,
        }
    }

    pub fn metadata(&self) -> &ClassMetadata {
        match self {
            ParsedSheet::Grades(gradebook) => &gradebook.metadata,
            ParsedSheet::Attendance(attendance) => &attendance.metadata,
        }
    }

    pub fn warnings(&self) -> &[ParseWarning] {
        match self {
            ParsedSheet::Grades(gradebook) => &gradebook.warnings,
            ParsedSheet::Attendance(attendance) => &attendance.warnings,
        }
    }

    pub fn gradebook(&self) -> Option<&ParsedGradebook> {
        match self {
            ParsedSheet::Grades(gradebook) => Some(gradebook),
            ParsedSheet::Attendance(_) => None,
        }
    }

    pub fn attendance(&self) -> Option<&ParsedAttendance> {
        match self {
            ParsedSheet::Grades(_) => None,
            ParsedSheet::Attendance(attendance) => Some(attendance),
        }
    }
}

/// Detecta el tipo de archivo y lo parsea en una sola pasada.
pub fn detect_and_parse(bytes: &[u8]) -> Result<ParsedSheet, EngineError> {
    let sheet = read_sheet(bytes)?;

    if looks_like_attendance_sheet(&sheet) {
        let attendance = crate::domain::attendance::parser::parse_attendance_sheet(&sheet)?;
        return Ok(ParsedSheet::Attendance(attendance));
    }

    let gradebook = crate::domain::grades::parser::parse_gradebook_sheet(&sheet)?;
    Ok(ParsedSheet::Grades(gradebook))
}

pub fn parse_gradebook(bytes: &[u8]) -> Result<ParsedGradebook, EngineError> {
    crate::domain::grades::parser::parse_gradebook(bytes)
}

pub fn parse_attendance(bytes: &[u8]) -> Result<ParsedAttendance, EngineError> {
    crate::domain::attendance::parser::parse_attendance(bytes)
}
