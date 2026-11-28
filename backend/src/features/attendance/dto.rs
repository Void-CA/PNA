use serde::Serialize;

use crate::domain::{AttendanceState, ClassMetadata};

#[derive(Debug, Clone, Serialize)]
pub struct AttendanceSessionDto {
    pub id: i64,
    pub date: String,
    pub label: String,
    pub position: i64,
    pub held: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct AttendanceSheetStudent {
    pub enrollment_id: i64,
    pub carnet: String,
    pub name: String,
    pub states: Vec<AttendanceState>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AttendanceSheet {
    pub partial_id: i64,
    pub ordinal: i64,
    pub metadata: ClassMetadata,
    pub sessions: Vec<AttendanceSessionDto>,
    pub students: Vec<AttendanceSheetStudent>,
}
