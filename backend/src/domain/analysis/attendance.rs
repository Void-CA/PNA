use serde::{Deserialize, Serialize};

use crate::domain::attendance::model::{AttendanceSheet, AttendanceState};
use crate::domain::grades::model::ParseWarning;
use crate::domain::parsing::metadata::ClassMetadata;

/// Asistencia mínima por parcial para conservar el derecho a examen.
pub const ATTENDANCE_MIN_PCT: f64 = 80.0;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AttendanceRight {
    Preserved,
    Lost,
    NoData,
}

/// Política única de derecho a examen por asistencia.
pub fn attendance_right_from_pct(pct: Option<f64>) -> AttendanceRight {
    let Some(pct) = pct else {
        return AttendanceRight::NoData;
    };

    if pct >= ATTENDANCE_MIN_PCT {
        AttendanceRight::Preserved
    } else {
        AttendanceRight::Lost
    }
}

pub fn worst_attendance_right(
    values: impl IntoIterator<Item = AttendanceRight>,
) -> AttendanceRight {
    let mut worst = AttendanceRight::NoData;
    for value in values {
        match value {
            AttendanceRight::Lost => return AttendanceRight::Lost,
            AttendanceRight::Preserved => worst = AttendanceRight::Preserved,
            AttendanceRight::NoData => {}
        }
    }
    worst
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttendanceStudentSummary {
    pub carnet: String,
    pub name: String,
    pub program: Option<String>,
    pub present: usize,
    pub absent: usize,
    pub justified: usize,
    pub other: usize,
    pub not_recorded: usize,
    pub total_sessions: usize,
    pub pct: Option<f64>,
    pub official_pct: Option<f64>,
    pub right: AttendanceRight,
    pub states: Vec<AttendanceState>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttendanceSessionSummary {
    pub label: String,
    pub date: Option<String>,
    pub position: usize,
    pub present: usize,
    pub absent: usize,
    pub justified: usize,
    pub other: usize,
    pub not_recorded: usize,
    pub held: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttendanceClassSummary {
    pub student_count: usize,
    pub session_count: usize,
    pub held_sessions: usize,
    pub overall_pct: Option<f64>,
    pub lost_right_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttendanceAnalysis {
    pub metadata: ClassMetadata,
    pub sessions: Vec<AttendanceSessionSummary>,
    pub students: Vec<AttendanceStudentSummary>,
    pub class: AttendanceClassSummary,
    pub warnings: Vec<ParseWarning>,
}

impl From<&AttendanceSheet> for AttendanceAnalysis {
    fn from(attendance: &AttendanceSheet) -> Self {
        let total_sessions = attendance.sessions.len();

        let mut students = attendance
            .records
            .iter()
            .map(|record| {
                let mut present = 0;
                let mut absent = 0;
                let mut justified = 0;
                let mut other = 0;
                let mut not_recorded = 0;

                for state in &record.states {
                    match state {
                        AttendanceState::Present => present += 1,
                        AttendanceState::Absent => absent += 1,
                        AttendanceState::Justified => justified += 1,
                        AttendanceState::NotRecorded => not_recorded += 1,
                        AttendanceState::Other(_) => other += 1,
                    }
                }

                let recorded = present + absent + justified + other;
                let pct = if recorded > 0 {
                    Some(present as f64 / recorded as f64 * 100.0)
                } else {
                    None
                };

                AttendanceStudentSummary {
                    carnet: record.carnet.clone(),
                    name: record.name.clone(),
                    program: record.program.clone(),
                    present,
                    absent,
                    justified,
                    other,
                    not_recorded,
                    total_sessions,
                    pct,
                    official_pct: record.official_percent,
                    right: attendance_right_from_pct(pct),
                    states: record.states.clone(),
                }
            })
            .collect::<Vec<_>>();

        let sessions = (0..total_sessions)
            .map(|position| {
                let mut present = 0;
                let mut absent = 0;
                let mut justified = 0;
                let mut other = 0;
                let mut not_recorded = 0;

                for record in &attendance.records {
                    match record.states.get(position) {
                        Some(AttendanceState::Present) => present += 1,
                        Some(AttendanceState::Absent) => absent += 1,
                        Some(AttendanceState::Justified) => justified += 1,
                        Some(AttendanceState::Other(_)) => other += 1,
                        _ => not_recorded += 1,
                    }
                }

                let session = &attendance.sessions[position];
                AttendanceSessionSummary {
                    label: session.label.clone(),
                    date: session.date.clone(),
                    position,
                    present,
                    absent,
                    justified,
                    other,
                    not_recorded,
                    held: session.held,
                }
            })
            .collect::<Vec<_>>();

        let total_present: usize = students.iter().map(|student| student.present).sum();
        let total_recorded: usize = students
            .iter()
            .map(|student| student.present + student.absent + student.justified + student.other)
            .sum();

        let class = AttendanceClassSummary {
            student_count: students.len(),
            session_count: total_sessions,
            held_sessions: attendance
                .sessions
                .iter()
                .filter(|session| session.held)
                .count(),
            overall_pct: if total_recorded > 0 {
                Some(total_present as f64 / total_recorded as f64 * 100.0)
            } else {
                None
            },
            lost_right_count: students
                .iter()
                .filter(|student| student.right == AttendanceRight::Lost)
                .count(),
        };

        students.sort_by(|a, b| {
            b.pct
                .unwrap_or(-1.0)
                .partial_cmp(&a.pct.unwrap_or(-1.0))
                .unwrap_or(std::cmp::Ordering::Equal)
        });

        Self {
            metadata: attendance.metadata.clone(),
            sessions,
            students,
            class,
            warnings: attendance.warnings.clone(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn attendance_right_uses_the_80_percent_threshold() {
        assert_eq!(
            attendance_right_from_pct(Some(80.0)),
            AttendanceRight::Preserved
        );
        assert_eq!(attendance_right_from_pct(Some(79.9)), AttendanceRight::Lost);
        assert_eq!(attendance_right_from_pct(None), AttendanceRight::NoData);
    }

    #[test]
    fn worst_attendance_right_prefers_lost() {
        assert_eq!(
            worst_attendance_right([AttendanceRight::Preserved, AttendanceRight::NoData,]),
            AttendanceRight::Preserved
        );
        assert_eq!(
            worst_attendance_right([AttendanceRight::Preserved, AttendanceRight::Lost,]),
            AttendanceRight::Lost
        );
        assert_eq!(
            worst_attendance_right([AttendanceRight::NoData]),
            AttendanceRight::NoData
        );
    }
}
