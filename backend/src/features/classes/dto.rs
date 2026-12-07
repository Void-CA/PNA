use serde::Serialize;

use crate::domain::{AnalysisDataset, ClassAnalytics, ClassMetadata, CourseAnalysis};

#[derive(Debug, Clone, Serialize)]
pub struct PartialInfo {
    pub id: i64,
    pub ordinal: i64,
    pub label: String,
    /// `closed` si el examen tiene al menos una nota mayor que 0; `open` en
    /// caso contrario. No se administra manualmente.
    pub status: String,
    /// Motivo del cierre; hoy solo puede ser `exam`.
    pub status_reason: Option<String>,
    pub planned_total: Option<f64>,
    /// Cada parcial vale 100 puntos.
    pub expected_total: f64,
    /// Puntos de las evaluaciones realmente aplicadas (excluye all-zero).
    pub observed_total: Option<f64>,
    /// Puntos que faltan por evaluar para llegar a 100.
    pub pending_total: Option<f64>,
    pub has_grades: bool,
    pub has_applied_grades: bool,
    pub has_attendance: bool,
    pub import_count: i64,
    pub last_import_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ClassInconsistency {
    pub code: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct ImportInfo {
    pub id: i64,
    pub file_name: String,
    pub kind: String,
    pub imported_at: i64,
    pub stored_path: Option<String>,
    pub active: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct ClassListItem {
    pub class_group_id: i64,
    pub period: String,
    pub course_code: String,
    pub course_name: String,
    pub group_label: String,
    pub year_label: Option<String>,
    pub program_label: Option<String>,
    pub student_count: i64,
    pub partial_count: i64,
    pub average_final: Option<f64>,
    pub approved_count: i64,
    pub finals_are_definitive: bool,
    pub attendance_pct: Option<f64>,
    pub last_import_at: Option<i64>,
    pub last_opened_at: Option<i64>,
    pub pinned: bool,
    pub archived: bool,
    pub archived_at: Option<i64>,
    pub open_count: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct ClassDetail {
    pub class_group_id: i64,
    pub metadata: ClassMetadata,
    pub partials: Vec<PartialInfo>,
    pub imports: Vec<ImportInfo>,
    pub course: CourseAnalysis,
    pub analytics: ClassAnalytics,
    pub dataset: AnalysisDataset,
    pub inconsistencies: Vec<ClassInconsistency>,
    pub pinned: bool,
    pub archived: bool,
    pub last_opened_at: Option<i64>,
}
