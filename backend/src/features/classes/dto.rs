use serde::Serialize;

use crate::domain::{ClassAnalytics, ClassMetadata, CourseAnalysis};

#[derive(Debug, Clone, Serialize)]
pub struct PartialInfo {
    pub id: i64,
    pub ordinal: i64,
    pub label: String,
    pub status: String,
    pub planned_total: Option<f64>,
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
    pub pinned: bool,
    pub archived: bool,
    pub last_opened_at: Option<i64>,
}
