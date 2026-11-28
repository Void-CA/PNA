use serde::{Deserialize, Serialize};

use crate::domain::{ClassMetadata, CourseAnalysis, ParseWarning};

#[derive(Debug, Clone, Serialize)]
pub struct DuplicateInfo {
    pub import_id: i64,
    pub class_group_id: i64,
    pub period: String,
    pub course_name: String,
    pub group_label: String,
    pub partial_ordinal: i64,
    pub imported_at: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct FileImportPreview {
    pub path: String,
    pub file_name: String,
    pub file_hash: String,
    pub size_bytes: i64,
    pub kind: String,
    pub metadata: ClassMetadata,
    pub student_count: usize,
    pub evaluation_count: usize,
    pub session_count: usize,
    pub suggested_partial: Option<i64>,
    pub duplicate: Option<DuplicateInfo>,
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
