use pna_core::{AttendanceState, ClassMetadata, CourseAnalysis, ParseWarning};
use serde::{Deserialize, Serialize};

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

#[derive(Debug, Clone, Serialize)]
pub struct PartialInfo {
    pub id: i64,
    pub ordinal: i64,
    pub label: String,
    pub has_grades: bool,
    pub has_attendance: bool,
    pub import_count: i64,
    pub last_import_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ImportInfo {
    pub id: i64,
    pub file_name: String,
    pub kind: String,
    pub imported_at: i64,
    pub stored_path: Option<String>,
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
    pub pinned: bool,
    pub archived: bool,
    pub last_opened_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AppInfo {
    pub version: String,
    pub database_path: String,
    pub data_dir: String,
    pub class_count: i64,
    pub student_count: i64,
    pub schema_version: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct BackupInfo {
    pub class_count: i64,
    pub student_count: i64,
    pub partial_count: i64,
    pub schema_version: i64,
    pub modified_at: Option<i64>,
}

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
