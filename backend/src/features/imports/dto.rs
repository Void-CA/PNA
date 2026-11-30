use serde::{Deserialize, Serialize};

use crate::domain::{ClassMetadata, CourseAnalysis, ParseWarning};

/// Importación ya guardada para la misma clase (periodo, asignatura y grupo).
#[derive(Debug, Clone, Serialize)]
pub struct ExistingImportInfo {
    pub import_id: i64,
    pub class_group_id: i64,
    pub partial_ordinal: i64,
    pub kind: String,
    pub file_name: String,
    pub imported_at: i64,
    pub student_count: i64,
    /// Evaluaciones para notas; sesiones para asistencia.
    pub item_count: i64,
    /// true si el archivo o sus datos coinciden exactamente con los ya guardados.
    pub identical: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct FileImportPreview {
    pub path: String,
    pub file_name: String,
    pub file_hash: String,
    pub content_hash: String,
    pub size_bytes: i64,
    pub kind: String,
    pub metadata: ClassMetadata,
    pub student_count: usize,
    pub evaluation_count: usize,
    pub session_count: usize,
    pub suggested_partial: Option<i64>,
    pub existing_imports: Vec<ExistingImportInfo>,
    pub warnings: Vec<ParseWarning>,
}

#[derive(Debug, Clone, Serialize)]
pub struct PreviewGroup {
    pub key: String,
    pub metadata: ClassMetadata,
    pub files: Vec<usize>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ImportPreview {
    pub files: Vec<FileImportPreview>,
    pub groups: Vec<PreviewGroup>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ImportAssignment {
    pub path: String,
    pub partial_ordinal: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CommitImportInput {
    pub files: Vec<ImportAssignment>,
    pub persist: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct ImportedCourse {
    pub class_group_id: Option<i64>,
    pub metadata: ClassMetadata,
    pub course: CourseAnalysis,
}

#[derive(Debug, Clone, Serialize)]
pub struct ImportResult {
    pub persisted: bool,
    pub courses: Vec<ImportedCourse>,
}
