use serde::{Deserialize, Serialize};

use crate::domain::grades::model::ParsedGradebook;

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

/// Procedencia de un valor académico.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum GradeSource {
    Official,
    Computed,
    Missing,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CourseResult {
    pub official_final: Option<f64>,
    pub computed_final: Option<f64>,
    pub final_grade: Option<f64>,
    pub source: GradeSource,
    pub definitive: bool,
    pub passed: Option<bool>,
    /// `official_final - computed_final` cuando ambos existen.
    pub discrepancy: Option<f64>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub struct PartialClosure {
    pub closed: bool,
}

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

/// Política única de cierre de parcial.
pub fn partial_closure(gradebook: &ParsedGradebook) -> PartialClosure {
    PartialClosure {
        closed: gradebook.has_positive_exam_grade(),
    }
}

/// Política única de resultado final del curso.
///
/// El valor oficial, si existe, gobierna. El calculado se conserva para
/// verificación y para marcar discrepancias.
pub fn course_result(
    np1: Option<f64>,
    np2: Option<f64>,
    official_final: Option<f64>,
    definitive: bool,
) -> CourseResult {
    let computed_final = match (np1, np2) {
        (Some(first), Some(second)) => Some(final_grade(first, second)),
        _ => None,
    };
    let final_grade = official_final.or(computed_final);
    let source = if official_final.is_some() {
        GradeSource::Official
    } else if computed_final.is_some() {
        GradeSource::Computed
    } else {
        GradeSource::Missing
    };
    let passed = final_grade.map(final_passed);
    let discrepancy = official_final
        .zip(computed_final)
        .map(|(official, computed)| official - computed);

    CourseResult {
        official_final,
        computed_final,
        final_grade,
        source,
        definitive,
        passed,
        discrepancy,
    }
}

pub fn course_status_for_result(
    np1: Option<f64>,
    np2: Option<f64>,
    declared_total_p1: f64,
    declared_total_p2: f64,
    result: &CourseResult,
) -> AcademicStatus {
    if (np1.is_some() && np2.is_some()) || result.official_final.is_some() {
        result
            .final_grade
            .map(|grade| {
                if final_passed(grade) {
                    AcademicStatus::Approved
                } else {
                    AcademicStatus::Failed
                }
            })
            .unwrap_or(AcademicStatus::InProgress)
    } else {
        course_status(np1, np2, declared_total_p1, declared_total_p2)
    }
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
