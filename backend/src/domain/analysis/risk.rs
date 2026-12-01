use serde::{Deserialize, Serialize};

use crate::domain::grades::rules::PASSING_SCORE;

/// Asistencia mínima por parcial para conservar el derecho a examen.
pub const ATTENDANCE_MIN_PCT: f64 = 80.0;

/// Banda descriptiva de rendimiento sobre puntos evaluados. No representa la
/// probabilidad de reprobar ni reemplaza a la proyección del curso.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AcademicRisk {
    OnTrack,
    Attention,
    AtRisk,
    HighRisk,
    NoData,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AttendanceRight {
    Preserved,
    Lost,
    NoData,
}

/// Política única de riesgo académico.
pub fn academic_risk_from_percent(percent: Option<f64>) -> AcademicRisk {
    let Some(percent) = percent else {
        return AcademicRisk::NoData;
    };

    if percent >= PASSING_SCORE {
        AcademicRisk::OnTrack
    } else if percent >= 60.0 {
        AcademicRisk::Attention
    } else if percent >= 50.0 {
        AcademicRisk::AtRisk
    } else {
        AcademicRisk::HighRisk
    }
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn academic_risk_uses_the_70_60_50_bands() {
        assert_eq!(academic_risk_from_percent(Some(70.0)), AcademicRisk::OnTrack);
        assert_eq!(
            academic_risk_from_percent(Some(69.9)),
            AcademicRisk::Attention
        );
        assert_eq!(academic_risk_from_percent(Some(60.0)), AcademicRisk::Attention);
        assert_eq!(academic_risk_from_percent(Some(59.9)), AcademicRisk::AtRisk);
        assert_eq!(academic_risk_from_percent(Some(50.0)), AcademicRisk::AtRisk);
        assert_eq!(
            academic_risk_from_percent(Some(49.9)),
            AcademicRisk::HighRisk
        );
        assert_eq!(academic_risk_from_percent(None), AcademicRisk::NoData);
    }

    #[test]
    fn attendance_right_uses_the_80_percent_threshold() {
        assert_eq!(
            attendance_right_from_pct(Some(80.0)),
            AttendanceRight::Preserved
        );
        assert_eq!(
            attendance_right_from_pct(Some(79.9)),
            AttendanceRight::Lost
        );
        assert_eq!(attendance_right_from_pct(None), AttendanceRight::NoData);
    }

    #[test]
    fn worst_attendance_right_prefers_lost() {
        assert_eq!(
            worst_attendance_right([
                AttendanceRight::Preserved,
                AttendanceRight::NoData,
            ]),
            AttendanceRight::Preserved
        );
        assert_eq!(
            worst_attendance_right([
                AttendanceRight::Preserved,
                AttendanceRight::Lost,
            ]),
            AttendanceRight::Lost
        );
        assert_eq!(
            worst_attendance_right([AttendanceRight::NoData]),
            AttendanceRight::NoData
        );
    }
}
