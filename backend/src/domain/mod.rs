pub mod analysis;
pub mod attendance;
pub mod error;
pub mod grades;
pub mod parsing;

pub use analysis::{
    ATTENDANCE_RISK_THRESHOLD, AttendanceAnalysis, AttendanceClassSummary,
    AttendanceSessionSummary, AttendanceStudentSummary, CourseAnalysis, CourseClassSummary,
    CourseStudentSummary, EvaluationSummary, PartialAnalysis, PartialClassSummary,
    StudentPartialSummary,
};
pub use attendance::{AttendanceRecord, AttendanceSession, AttendanceState, ParsedAttendance};
pub use error::EngineError;
pub use grades::{
    AcademicStatus, AggregateColumn, AggregateKind, EvaluationColumn, GradeRecord, GradeValue,
    MaxScoreSource, PASSING_SCORE, ParseWarning, ParsedGradebook, course_status, final_grade,
    final_passed, mathematically_possible, parse_cell, partial_status, points_needed_in_p2,
};
pub use parsing::{
    ClassMetadata, ParsedSheet, SheetKind, detect_and_parse, parse_attendance, parse_gradebook,
    parse_metadata,
};
