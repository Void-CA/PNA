use serde::{Deserialize, Serialize};

/// Nota mínima aprobatoria del curso.
pub const PASSING_SCORE: f64 = 70.0;

/// Suma mínima de ambos parciales para que el promedio redondeado llegue a 70.
///
/// `round((NP1 + NP2) / 2) >= 70` equivale a `NP1 + NP2 >= 139`, no a 140:
/// un promedio de 69.5 se redondea a 70.
pub const MIN_PASSING_SUM: f64 = 139.0;

/// Puntos máximos de un parcial (cada NP está expresada sobre 100).
pub const TOTAL_PARTIAL_POINTS: f64 = 100.0;

const SCORE_EPSILON: f64 = 1e-9;

/// Un grupo muy pequeño no da evidencia suficiente: un 0 individual puede ser
/// una nota real. La regla se activa con cursos de al menos este tamaño.
const MIN_ALL_ZERO_ROSTER: usize = 5;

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
    (MIN_PASSING_SUM - np1).max(0.0)
}

/// ¿Sigue siendo posible aprobar con la nota del primer parcial?
pub fn mathematically_possible(np1: f64) -> bool {
    MIN_PASSING_SUM - np1 <= TOTAL_PARTIAL_POINTS
}

pub fn final_passed(final_grade: f64) -> bool {
    final_grade >= PASSING_SCORE
}

/// ¿La evaluación probablemente todavía no se realizó?
///
/// Una columna con todos los estudiantes en 0 suele indicar que la evaluación
/// aún no se aplicó, no que todo el grupo haya sacado cero. Se exige que la
/// columna esté completa para no confundir este caso con notas faltantes.
pub fn evaluation_likely_not_applied(scores: &[f64], roster: usize) -> bool {
    roster >= MIN_ALL_ZERO_ROSTER
        && scores.len() == roster
        && scores
            .iter()
            .all(|score| score.abs() <= SCORE_EPSILON)
}

/// Clasificación de riesgo académico de un parcial según su avance.
///
/// Las bandas son 70 / 60 / 50 sobre el porcentaje obtenido, no sobre la
/// proyección de la nota final. Un parcial bajo no implica que el curso esté
/// perdido: eso se decide con la nota final cuando se conocen ambos parciales.
pub fn partial_status(np: f64, declared_total: f64) -> AcademicStatus {
    let progress = if declared_total > 0.0 {
        np / declared_total * 100.0
    } else {
        0.0
    };

    match progress {
        p if p >= PASSING_SCORE => AcademicStatus::OnTrack,
        p if p >= 60.0 => AcademicStatus::Warning,
        p if p >= 50.0 => AcademicStatus::Critical,
        _ => AcademicStatus::Failed,
    }
}

/// Estado del curso cuando se conocen uno o ambos parciales.
///
/// Con ambos parciales el resultado es definitivo (aprobado/reprobado). Con un
/// solo parcial se muestra la banda de riesgo académico de ese parcial.
pub fn course_status(
    np1: Option<f64>,
    np2: Option<f64>,
    declared_total_p1: f64,
    declared_total_p2: f64,
) -> AcademicStatus {
    match (np1, np2) {
        (Some(first), Some(second)) => {
            if final_passed(final_grade(first, second)) {
                AcademicStatus::Approved
            } else {
                AcademicStatus::Failed
            }
        }
        (Some(first), None) => partial_status(first, declared_total_p1),
        (None, Some(second)) => partial_status(second, declared_total_p2),
        (None, None) => AcademicStatus::InProgress,
    }
}

#[cfg(test)]
mod tests;
