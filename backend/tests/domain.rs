use std::path::PathBuf;

use pna_lib::domain::{
    AttendanceAnalysis, CourseAnalysis, EngineError, SheetKind, detect_and_parse, parse_attendance,
    parse_gradebook,
};

fn fixture(name: &str) -> Vec<u8> {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("tests")
        .join("fixtures")
        .join(name);
    std::fs::read(&path).unwrap_or_else(|error| panic!("No se pudo leer {path:?}: {error}"))
}

#[test]
fn detects_all_eight_files() {
    let cases = [
        ("grades_p1_estructuras.xls", SheetKind::Grades),
        ("grades_p2_estructuras.xls", SheetKind::Grades),
        ("grades_p1_lenguaje.xls", SheetKind::Grades),
        ("grades_p2_lenguaje.xls", SheetKind::Grades),
        ("attendance_p1_estructuras.xls", SheetKind::Attendance),
        ("attendance_p2_estructuras.xls", SheetKind::Attendance),
        ("attendance_p1_lenguaje.xls", SheetKind::Attendance),
        ("attendance_p2_lenguaje.xls", SheetKind::Attendance),
    ];

    for (name, expected) in cases {
        let parsed = detect_and_parse(&fixture(name)).unwrap();
        assert_eq!(parsed.kind(), expected, "{name}");
        assert_eq!(
            parsed.metadata().period.as_deref(),
            Some("IIIC-2026"),
            "{name}"
        );
    }
}

#[test]
fn parses_estructuras_partial_one() {
    let gradebook = parse_gradebook(&fixture("grades_p1_estructuras.xls")).unwrap();

    assert_eq!(gradebook.metadata.course_code.as_deref(), Some("0406"));
    assert_eq!(
        gradebook.metadata.course_name.as_deref(),
        Some("Estructuras de Datos")
    );
    assert_eq!(gradebook.metadata.group_label.as_deref(), Some("Gpo 1"));
    assert_eq!(gradebook.metadata.year_label.as_deref(), Some("III AÑO"));
    assert_eq!(gradebook.metadata.program_label.as_deref(), Some("IMS"));
    assert_eq!(gradebook.records.len(), 31);
    assert_eq!(gradebook.evaluations.len(), 8); // 7 prácticas + CEC
    assert_eq!(gradebook.declared_total(), 60.0);

    let first = &gradebook.records[0];
    assert_eq!(first.carnet, "24-A0201-0203");
    assert_eq!(gradebook.official_np(first), Some(36.0));
    assert_eq!(gradebook.computed_np(first), 36.0);
    assert_eq!(gradebook.official_final(first), Some(54.0));
}

#[test]
fn parses_estructuras_partial_two() {
    let gradebook = parse_gradebook(&fixture("grades_p2_estructuras.xls")).unwrap();

    assert_eq!(gradebook.records.len(), 31);
    assert_eq!(gradebook.evaluations.len(), 8); // 6 prácticas + examen + CEC
    assert_eq!(gradebook.declared_total(), 100.0);

    let first = &gradebook.records[0];
    assert_eq!(gradebook.official_np(first), Some(72.0));
    assert_eq!(gradebook.computed_np(first), 72.0);
    assert_eq!(gradebook.official_final(first), None);
}

#[test]
fn parses_lenguaje_partial_one() {
    let gradebook = parse_gradebook(&fixture("grades_p1_lenguaje.xls")).unwrap();

    assert_eq!(gradebook.metadata.course_code.as_deref(), Some("0404"));
    assert_eq!(
        gradebook.metadata.course_name.as_deref(),
        Some("Lenguaje de Programación II")
    );
    assert_eq!(gradebook.metadata.program_label.as_deref(), Some("IEM"));
    assert_eq!(gradebook.records.len(), 18);
    assert_eq!(gradebook.evaluations.len(), 5); // 4 prácticas + CEC
    assert_eq!(gradebook.declared_total(), 55.0);

    let first = &gradebook.records[0];
    assert_eq!(gradebook.official_np(first), Some(29.0));
    assert_eq!(gradebook.official_final(first), Some(41.0));
}

#[test]
fn parses_lenguaje_partial_two() {
    let gradebook = parse_gradebook(&fixture("grades_p2_lenguaje.xls")).unwrap();

    assert_eq!(gradebook.records.len(), 18);
    assert_eq!(gradebook.evaluations.len(), 8);
    assert_eq!(gradebook.declared_total(), 100.0);

    let first = &gradebook.records[0];
    assert_eq!(gradebook.official_np(first), Some(53.0));
    assert_eq!(gradebook.computed_np(first), 53.0);
    assert_eq!(gradebook.official_final(first), None);
}

#[test]
fn course_final_matches_official_nota_final() {
    let p1 = parse_gradebook(&fixture("grades_p1_estructuras.xls")).unwrap();
    let p2 = parse_gradebook(&fixture("grades_p2_estructuras.xls")).unwrap();
    let course = CourseAnalysis::build(Some(&p1), Some(&p2), None, None);

    assert_eq!(course.class.student_count, 31);
    assert_eq!(course.class.partial1_students, 31);
    assert_eq!(course.class.partial2_students, 31);

    let first = course
        .students
        .iter()
        .find(|student| student.carnet == "24-A0201-0203")
        .unwrap();
    assert_eq!(first.np1, Some(36.0));
    assert_eq!(first.np2, Some(72.0));
    assert_eq!(first.final_grade, Some(54.0));
    assert_eq!(first.official_final, Some(54.0));
    assert_eq!(first.passed, Some(false));
    assert_eq!(first.points_needed_in_p2, Some(104.0));
    assert_eq!(first.mathematically_possible, Some(false));

    let mut checked = 0;
    for student in &course.students {
        if let (Some(final_grade), Some(official)) = (student.final_grade, student.official_final) {
            assert_eq!(final_grade, official, "carnet {}", student.carnet);
            checked += 1;
        }
    }
    assert_eq!(checked, 31);
}

#[test]
fn course_final_matches_lenguaje_official_nota_final() {
    let p1 = parse_gradebook(&fixture("grades_p1_lenguaje.xls")).unwrap();
    let p2 = parse_gradebook(&fixture("grades_p2_lenguaje.xls")).unwrap();
    let course = CourseAnalysis::build(Some(&p1), Some(&p2), None, None);

    assert_eq!(course.class.student_count, 18);

    let first = course
        .students
        .iter()
        .find(|student| student.carnet == "25-A1001-0402")
        .unwrap();
    assert_eq!(first.np1, Some(29.0));
    assert_eq!(first.np2, Some(53.0));
    assert_eq!(first.final_grade, Some(41.0));
    assert_eq!(first.official_final, Some(41.0));

    let mut checked = 0;
    for student in &course.students {
        if let (Some(final_grade), Some(official)) = (student.final_grade, student.official_final) {
            assert_eq!(final_grade, official, "carnet {}", student.carnet);
            checked += 1;
        }
    }
    assert_eq!(checked, 18);
}

#[test]
fn parses_attendance_estructuras_partial_one() {
    let attendance = parse_attendance(&fixture("attendance_p1_estructuras.xls")).unwrap();

    assert_eq!(attendance.metadata.course_code.as_deref(), Some("0406"));
    assert_eq!(attendance.metadata.program_label.as_deref(), Some("IMS"));
    assert_eq!(attendance.records.len(), 31);
    assert_eq!(attendance.sessions.len(), 11);
    assert_eq!(
        attendance
            .sessions
            .iter()
            .filter(|session| session.held)
            .count(),
        11
    );
    assert_eq!(attendance.records[0].official_percent, Some(82.0));

    let analysis = AttendanceAnalysis::from(&attendance);
    assert_eq!(analysis.class.student_count, 31);
    assert_eq!(analysis.class.session_count, 11);
    assert_eq!(
        analysis
            .students
            .iter()
            .map(|student| student.present)
            .sum::<usize>(),
        313
    );
    assert_eq!(
        analysis
            .students
            .iter()
            .map(|student| student.absent)
            .sum::<usize>(),
        26
    );
    assert_eq!(
        analysis
            .students
            .iter()
            .map(|student| student.justified)
            .sum::<usize>(),
        2
    );
}

#[test]
fn parses_attendance_estructuras_partial_two() {
    let attendance = parse_attendance(&fixture("attendance_p2_estructuras.xls")).unwrap();

    assert_eq!(attendance.records.len(), 31);
    assert_eq!(attendance.sessions.len(), 14);
    assert_eq!(
        attendance
            .sessions
            .iter()
            .filter(|session| session.held)
            .count(),
        10
    );

    let analysis = AttendanceAnalysis::from(&attendance);
    assert_eq!(analysis.class.session_count, 14);
    assert_eq!(analysis.class.held_sessions, 10);
    assert_eq!(
        analysis
            .students
            .iter()
            .map(|student| student.present)
            .sum::<usize>(),
        278
    );
    assert_eq!(
        analysis
            .students
            .iter()
            .map(|student| student.absent)
            .sum::<usize>(),
        30
    );
    assert_eq!(
        analysis
            .students
            .iter()
            .map(|student| student.justified)
            .sum::<usize>(),
        2
    );
}

#[test]
fn parses_attendance_lenguaje_files() {
    let p1 = parse_attendance(&fixture("attendance_p1_lenguaje.xls")).unwrap();
    let p2 = parse_attendance(&fixture("attendance_p2_lenguaje.xls")).unwrap();

    assert_eq!(p1.records.len(), 18);
    assert_eq!(p1.sessions.len(), 10);
    assert_eq!(p2.records.len(), 18);
    assert_eq!(p2.sessions.len(), 14);

    let analysis1 = AttendanceAnalysis::from(&p1);
    let analysis2 = AttendanceAnalysis::from(&p2);

    assert_eq!(
        analysis1
            .students
            .iter()
            .map(|student| student.present)
            .sum::<usize>(),
        170
    );
    assert_eq!(
        analysis1
            .students
            .iter()
            .map(|student| student.absent)
            .sum::<usize>(),
        6
    );
    assert_eq!(
        analysis1
            .students
            .iter()
            .map(|student| student.justified)
            .sum::<usize>(),
        4
    );
    assert_eq!(
        analysis2
            .students
            .iter()
            .map(|student| student.present)
            .sum::<usize>(),
        175
    );
    assert_eq!(
        analysis2
            .students
            .iter()
            .map(|student| student.absent)
            .sum::<usize>(),
        4
    );
    assert_eq!(
        analysis2
            .students
            .iter()
            .map(|student| student.justified)
            .sum::<usize>(),
        1
    );
    assert_eq!(analysis2.class.held_sessions, 10);
}

#[test]
fn combined_course_includes_attendance() {
    let p1 = parse_gradebook(&fixture("grades_p1_estructuras.xls")).unwrap();
    let p2 = parse_gradebook(&fixture("grades_p2_estructuras.xls")).unwrap();
    let a1 = parse_attendance(&fixture("attendance_p1_estructuras.xls")).unwrap();
    let a2 = parse_attendance(&fixture("attendance_p2_estructuras.xls")).unwrap();
    let course = CourseAnalysis::build(Some(&p1), Some(&p2), Some(&a1), Some(&a2));

    let student = course
        .students
        .iter()
        .find(|student| student.carnet == "24-A0201-0203")
        .unwrap();
    assert!(student.attendance_pct.is_some());
    assert_eq!(course.class.student_count, 31);
}

#[test]
fn rejects_empty_and_invalid_input() {
    assert!(matches!(
        detect_and_parse(&[]),
        Err(EngineError::EmptyInput)
    ));
    assert!(detect_and_parse(b"not an excel file").is_err());
}
