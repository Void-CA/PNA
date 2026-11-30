use super::*;

#[test]
fn final_grade_matches_official_rounding() {
    assert_eq!(final_grade(36.0, 72.0), 54.0);
    assert_eq!(final_grade(29.0, 88.0), 58.5_f64.round());
    assert_eq!(final_grade(29.0, 82.0), 55.5_f64.round());
}

#[test]
fn points_needed_uses_course_target() {
    assert_eq!(points_needed_in_p2(40.0), 100.0);
    assert_eq!(points_needed_in_p2(80.0), 60.0);
    assert_eq!(points_needed_in_p2(100.0), 40.0);
    assert_eq!(points_needed_in_p2(36.0), 104.0);
}

#[test]
fn impossible_cases_are_failed() {
    assert!(!mathematically_possible(39.9));
    assert!(mathematically_possible(40.0));
    assert_eq!(partial_status(29.9, 60.0), AcademicStatus::Failed);
}

#[test]
fn partial_risk_uses_percentage_bands() {
    assert_eq!(partial_status(36.0, 60.0), AcademicStatus::Warning);
    assert_eq!(partial_status(42.0, 60.0), AcademicStatus::OnTrack);
    assert_eq!(partial_status(35.9, 60.0), AcademicStatus::Critical);
    assert_eq!(partial_status(29.9, 60.0), AcademicStatus::Failed);
}

#[test]
fn course_outcome_uses_final_grade_not_partial_projection() {
    assert_eq!(
        course_status(Some(36.0), Some(72.0), 60.0, 100.0),
        AcademicStatus::Failed
    );
    assert_eq!(
        course_status(Some(80.0), Some(60.0), 100.0, 100.0),
        AcademicStatus::Approved
    );
    assert_eq!(
        course_status(Some(36.0), None, 60.0, 100.0),
        AcademicStatus::Warning
    );
    assert_eq!(
        course_status(None, None, 60.0, 100.0),
        AcademicStatus::InProgress
    );
}
