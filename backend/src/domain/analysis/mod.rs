mod attendance;
mod course;
mod partial;
mod risk;
mod stats;

pub use attendance::{
    AttendanceAnalysis, AttendanceClassSummary, AttendanceSessionSummary,
    AttendanceStudentSummary,
};
pub use course::{CourseAnalysis, CourseClassSummary, CourseStudentSummary};
pub use partial::{EvaluationSummary, PartialAnalysis, PartialClassSummary, StudentPartialSummary};
pub use risk::{
    ATTENDANCE_MIN_PCT, AcademicRisk, AttendanceRight, academic_risk_from_percent,
    attendance_right_from_pct, worst_attendance_right,
};
