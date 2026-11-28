pub mod analysis;
pub mod attendance;
pub mod error;
pub mod grades;
pub mod models;
pub mod parser;
pub mod rules;
pub mod sheet;

pub use analysis::{
    ATTENDANCE_RISK_THRESHOLD, AttendanceAnalysis, AttendanceClassSummary,
    AttendanceSessionSummary, AttendanceStudentSummary, CourseAnalysis, CourseClassSummary,
    CourseStudentSummary, EvaluationSummary, PartialAnalysis, PartialClassSummary,
    StudentPartialSummary,
};
pub use error::EngineError;
pub use models::attendance::{
    AttendanceRecord, AttendanceSession, AttendanceState, ParsedAttendance,
};
pub use models::gradebook::{
    AggregateColumn, AggregateKind, EvaluationColumn, GradeRecord, GradeValue, MaxScoreSource,
    ParseWarning, ParsedGradebook, parse_cell,
};
pub use models::metadata::{ClassMetadata, parse_metadata};
pub use parser::{ParsedSheet, SheetKind, detect_and_parse, parse_attendance, parse_gradebook};
pub use rules::{
    AcademicStatus, PASSING_SCORE, course_status, final_grade, final_passed,
    mathematically_possible, partial_status, points_needed_in_p2,
};
