pub mod analysis;
pub mod analytics;
pub mod attendance;
pub mod carnet;
pub mod error;
pub mod grades;
pub mod parsing;

pub use analysis::{
    ATTENDANCE_MIN_PCT, AttendanceAnalysis, AttendanceClassSummary, AttendanceRight,
    AttendanceSessionSummary, AttendanceStudentSummary, CourseAnalysis, CourseClassSummary,
    CourseStudentSummary, EvaluationSummary, PartialAnalysis, PartialClassSummary,
    PartialPerformanceLevel, StudentPartialSummary, attendance_right_from_pct,
    worst_attendance_right,
};
pub use analytics::{
    Alignment, AnalysisAttendance, AnalysisDataset, AnalysisDatasetEvidence, AnalysisEvaluation,
    AnalysisEvaluationCoverage, AnalysisMaxSourceCount, AnalysisMissingCount, AnalysisMissingReason,
    AnalysisPartialEvidence, AnalysisPartialInfo, AnalysisPartialProfile, AnalysisPartials,
    AnalysisProfile, AnalysisRosterEvidence, AnalysisScore, AnalysisStudent, ClassAnalytics,
    ClassProjection, Concentration, ConsistencyBand, DataStatus, EvaluationAnalytics,
    EvaluationRole, ExamAnalytics, ExamSource, Interval, IntervalKind, MetricNote,
    PartialEvaluationAnalytics, PartialStatus, ProjectionPhase, ProjectionScenario,
    ProjectionStatus, ScenarioKind, StudentConsistency, StudentProjection, Validity, WeightBasis,
    build_analysis_dataset, build_p1_projection, build_projection,
};
pub use attendance::{AttendanceRecord, AttendanceSession, AttendanceSheet, AttendanceState};
pub use carnet::{carnet_identity, carnet_segments, prefer_carnet};
pub use error::EngineError;
pub use grades::{
    AcademicStatus, AggregateColumn, AggregateKind, CourseResult, EvaluationColumn, EvaluationKind,
    GradeRecord, GradeSource, GradeValue, Gradebook, MIN_PASSING_SUM, MaxScoreSource,
    PASSING_SCORE, ParseWarning, PartialClosure, TOTAL_PARTIAL_POINTS, course_result,
    course_status_for_result, final_grade, final_passed, mathematically_possible, parse_cell,
    partial_closure, points_needed_in_p2,
};
pub use parsing::{
    ClassMetadata, ParsedSheet, SheetKind, detect_and_parse, parse_attendance, parse_gradebook,
    parse_metadata,
};
