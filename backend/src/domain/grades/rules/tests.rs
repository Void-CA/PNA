use super::*;

#[test]
fn final_grade_matches_official_rounding() {
    assert_eq!(final_grade(36.0, 72.0), 54.0);
    assert_eq!(final_grade(29.0, 88.0), 58.5_f64.round());
    assert_eq!(final_grade(29.0, 82.0), 55.5_f64.round());
}

#[test]
fn points_needed_uses_course_target() {
    assert_eq!(points_needed_in_p2(40.0), 99.0);
    assert_eq!(points_needed_in_p2(80.0), 59.0);
    assert_eq!(points_needed_in_p2(100.0), 39.0);
    assert_eq!(points_needed_in_p2(36.0), 103.0);
}

#[test]
fn impossible_cases_are_failed() {
    assert!(!mathematically_possible(38.9));
    assert!(mathematically_possible(39.0));
    assert_eq!(partial_status(29.9, 60.0), AcademicStatus::Failed);
}

#[test]
fn rounding_boundary_still_passes() {
    // 69.5 se redondea a 70: el mínimo exacto es 139, no 140.
    assert_eq!(final_grade(39.0, 100.0), 70.0);
    assert!(final_passed(final_grade(39.0, 100.0)));
    assert_eq!(final_grade(38.0, 100.0), 69.0);
    assert!(!final_passed(final_grade(38.0, 100.0)));
}

#[test]
fn partial_risk_uses_percentage_bands() {
    assert_eq!(partial_status(36.0, 60.0), AcademicStatus::Warning);
    assert_eq!(partial_status(42.0, 60.0), AcademicStatus::OnTrack);
    assert_eq!(partial_status(35.9, 60.0), AcademicStatus::Critical);
    assert_eq!(partial_status(29.9, 60.0), AcademicStatus::Failed);
}

#[test]
fn all_zero_evaluation_is_likely_not_applied() {
    assert!(evaluation_likely_not_applied(&[0.0, 0.0, 0.0, 0.0, 0.0], 5));
    assert!(!evaluation_likely_not_applied(
        &[0.0, 0.0, 4.0, 0.0, 0.0],
        5
    ));
    assert!(
        !evaluation_likely_not_applied(&[0.0, 0.0, 0.0, 0.0], 5),
        "una columna incompleta no permite concluir que no se aplicó"
    );
    assert!(
        !evaluation_likely_not_applied(&[0.0, 0.0], 2),
        "un grupo demasiado pequeño no da evidencia suficiente"
    );
}

#[test]
fn official_final_governs_and_records_discrepancy() {
    let result = course_result(Some(80.0), Some(90.0), Some(88.0), true);

    assert_eq!(result.computed_final, Some(85.0));
    assert_eq!(result.official_final, Some(88.0));
    assert_eq!(result.final_grade, Some(88.0));
    assert_eq!(result.source, GradeSource::Official);
    assert_eq!(result.discrepancy, Some(3.0));
    assert_eq!(result.passed, Some(true));
    assert!(result.definitive);
}

#[test]
fn computed_final_is_used_when_official_is_missing() {
    let result = course_result(Some(80.0), Some(90.0), None, false);

    assert_eq!(result.computed_final, Some(85.0));
    assert_eq!(result.final_grade, Some(85.0));
    assert_eq!(result.source, GradeSource::Computed);
    assert_eq!(result.discrepancy, None);
    assert!(!result.definitive);
}

#[test]
fn course_status_uses_the_authoritative_final() {
    let result = course_result(Some(80.0), Some(50.0), Some(75.0), true);

    assert_eq!(
        course_status_for_result(Some(80.0), Some(50.0), 100.0, 100.0, &result),
        AcademicStatus::Approved,
        "la nota final oficial gobierna sobre el promedio calculado"
    );
}

#[test]
fn official_final_governs_even_without_partial_nps() {
    let result = course_result(None, None, Some(78.0), false);

    assert_eq!(result.final_grade, Some(78.0));
    assert_eq!(result.source, GradeSource::Official);
    assert_eq!(
        course_status_for_result(None, None, 0.0, 0.0, &result),
        AcademicStatus::Approved
    );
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
