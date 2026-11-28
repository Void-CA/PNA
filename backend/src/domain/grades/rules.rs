use serde::{Deserialize, Serialize};

/// Nota mínima aprobatoria del curso.
pub const PASSING_SCORE: f64 = 70.0;

/// La nota final es el promedio de las notas parciales: (NP1 + NP2) / 2.
pub const FINAL_TARGET: f64 = PASSING_SCORE * 2.0;

/// Puntos máximos de un parcial (cada NP está expresada sobre 100).
pub const TOTAL_PARTIAL_POINTS: f64 = 100.0;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub enum AcademicStatus {
    /// El curso ya está aprobado.
    Approved,
    /// Va bien, pero la nota final todavía no está cerrada.
    OnTrack,
    /// Puede aprobar, pero necesita mejorar.
    Warning,
    /// Matemáticamente posible, pero requiere un rendimiento muy alto.
    Critical,
    /// Matemáticamente imposible llegar a 70.
    Failed,
    /// Todavía no hay notas suficientes para clasificar.
    InProgress,
}

/// Nota final del curso: promedio de ambos parciales, redondeado como el sistema oficial.
pub fn final_grade(np1: f64, np2: f64) -> f64 {
    ((np1 + np2) / 2.0).round()
}

/// Puntos que el estudiante necesita en el segundo parcial para llegar a 70.
/// Puede superar 100, lo que significa que ya no es posible aprobar.
pub fn points_needed_in_p2(np1: f64) -> f64 {
    (FINAL_TARGET - np1).max(0.0)
}

/// ¿Sigue siendo posible aprobar con la nota del primer parcial?
pub fn mathematically_possible(np1: f64) -> bool {
    FINAL_TARGET - np1 <= TOTAL_PARTIAL_POINTS
}

pub fn final_passed(final_grade: f64) -> bool {
    final_grade >= PASSING_SCORE
}

/// Clasificación provisional de un parcial a partir de su avance.
pub fn partial_status(np: f64, declared_total: f64) -> AcademicStatus {
    if !mathematically_possible(np) {
        return AcademicStatus::Failed;
    }

    let progress = if declared_total > 0.0 {
        np / declared_total * 100.0
    } else {
        0.0
    };

    match progress {
        p if p >= PASSING_SCORE => AcademicStatus::OnTrack,
        p if p >= 50.0 => AcademicStatus::Warning,
        _ => AcademicStatus::Critical,
    }
}

/// Estado del curso cuando se conocen uno o ambos parciales.
pub fn course_status(np1: Option<f64>, np2: Option<f64>, declared_total_p1: f64) -> AcademicStatus {
    match (np1, np2) {
        (Some(first), Some(second)) => {
            if final_passed(final_grade(first, second)) {
                AcademicStatus::Approved
            } else {
                AcademicStatus::Failed
            }
        }
        (Some(first), None) => partial_status(first, declared_total_p1),
        (None, Some(second)) => partial_status(second, declared_total_p1),
        (None, None) => AcademicStatus::InProgress,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn final_grade_matches_official_rounding() {
        assert_eq!(final_grade(36.0, 72.0), 54.0);
        assert_eq!(final_grade(29.0, 88.0), 58.5_f64.round());
        assert_eq!(final_grade(29.0, 82.0), 55.5_f64.round());
    }

    #[test]
    fn points_needed_uses_course_target() {
        assert_eq!(points_needed_in_p2(40.0), 100.0);
        assert_eq!(points_needed_in_p2(80.0), 60.0);
        assert_eq!(points_needed_in_p2(100.0), 40.0);
        assert_eq!(points_needed_in_p2(36.0), 104.0);
    }

    #[test]
    fn impossible_cases_are_failed() {
        assert!(!mathematically_possible(39.9));
        assert!(mathematically_possible(40.0));
        assert_eq!(partial_status(36.0, 60.0), AcademicStatus::Failed);
    }
}
