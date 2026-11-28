#![allow(clippy::too_many_arguments)]

use magic_orm::prelude::*;

#[derive(MagicModel, Debug, Clone)]
#[magic(table = "periods")]
pub struct Period {
    pub id: i64,
    pub code: String,
    pub created_at: i64,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(table = "courses")]
pub struct Course {
    pub id: i64,
    pub code: String,
    pub name: String,
    pub created_at: i64,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(table = "class_groups")]
pub struct ClassGroup {
    pub id: i64,
    #[FK(Period)]
    pub period_id: i64,
    #[FK(Course)]
    pub course_id: i64,
    pub group_label: String,
    pub year_label: Option<String>,
    pub program_label: Option<String>,
    pub pinned: bool,
    pub archived_at: Option<i64>,
    pub last_opened_at: Option<i64>,
    pub open_count: i64,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(table = "students")]
pub struct Student {
    pub id: i64,
    pub carnet: String,
    pub name: String,
    pub email: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(table = "enrollments")]
pub struct Enrollment {
    pub id: i64,
    #[FK(ClassGroup)]
    pub class_group_id: i64,
    #[FK(Student)]
    pub student_id: i64,
    pub created_at: i64,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(table = "partials")]
pub struct Partial {
    pub id: i64,
    #[FK(ClassGroup)]
    pub class_group_id: i64,
    pub ordinal: i64,
    pub label: String,
    pub created_at: i64,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(table = "evaluations")]
pub struct Evaluation {
    pub id: i64,
    #[FK(Partial)]
    pub partial_id: i64,
    pub name: String,
    pub position: i64,
    pub max_score: Option<f64>,
    pub max_score_source: String,
    pub weight_percent: Option<f64>,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(table = "aggregate_columns")]
pub struct AggregateColumn {
    pub id: i64,
    #[FK(Partial)]
    pub partial_id: i64,
    pub name: String,
    pub kind: String,
    pub position: i64,
    pub weight_percent: Option<f64>,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(table = "grades")]
pub struct Grade {
    pub id: i64,
    #[FK(Enrollment)]
    pub enrollment_id: i64,
    #[FK(Evaluation)]
    pub evaluation_id: i64,
    pub status: String,
    pub numeric_value: Option<f64>,
    pub obtained: Option<f64>,
    pub total: Option<f64>,
    pub label: Option<String>,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(table = "attendance_sessions")]
pub struct AttendanceSessionRow {
    pub id: i64,
    #[FK(Partial)]
    pub partial_id: i64,
    pub session_date: String,
    pub label: String,
    pub position: i64,
    pub held: bool,
}

#[derive(MagicModel, Debug, Clone)]
#[magic(table = "attendance_records")]
pub struct AttendanceRecordRow {
    pub id: i64,
    #[FK(Enrollment)]
    pub enrollment_id: i64,
    #[FK(AttendanceSessionRow)]
    pub session_id: i64,
    pub state: String,
}

#[allow(clippy::too_many_arguments)]
#[derive(MagicModel, Debug, Clone)]
#[magic(table = "partial_results")]
pub struct PartialResult {
    pub id: i64,
    #[FK(Enrollment)]
    pub enrollment_id: i64,
    #[FK(Partial)]
    pub partial_id: i64,
    pub acu: Option<f64>,
    pub cec: Option<f64>,
    pub exa: Option<f64>,
    pub np: Option<f64>,
    pub final_grade: Option<f64>,
    pub official_attendance_pct: Option<f64>,
}

#[allow(clippy::too_many_arguments)]
#[derive(MagicModel, Debug, Clone)]
#[magic(table = "imports")]
pub struct ImportRow {
    pub id: i64,
    pub file_name: String,
    pub file_hash: String,
    pub size_bytes: i64,
    pub kind: String,
    pub period_code: String,
    pub course_code: String,
    pub group_label: String,
    #[FK(Partial)]
    pub partial_id: i64,
    pub imported_at: i64,
    pub stored_path: Option<String>,
    pub summary_json: Option<String>,
}

register_models!(
    Period,
    Course,
    ClassGroup,
    Student,
    Enrollment,
    Partial,
    Evaluation,
    AggregateColumn,
    Grade,
    AttendanceSessionRow,
    AttendanceRecordRow,
    PartialResult,
    ImportRow
);
