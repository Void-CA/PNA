use std::path::PathBuf;

use pna_lib::domain::{
    AggregateColumn, AggregateKind, AttendanceAnalysis, ClassAnalytics, ClassMetadata,
    ConsistencyBand, CourseAnalysis, DataStatus, EngineError, EvaluationColumn, EvaluationKind,
    EvaluationRole, ExamSource, GradeRecord, GradeValue, MaxScoreSource, MetricNote,
    PartialEvaluationAnalytics, PartialStatus, Gradebook, ProjectionPhase, ProjectionStatus,
    SheetKind, Validity, WeightBasis, build_analysis_dataset, build_p1_projection, build_projection,
    detect_and_parse, parse_attendance, parse_gradebook,
};

fn fixture(name: &str) -> Vec<u8> {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("tests")
        .join("fixtures")
        .join(name);
    std::fs::read(&path).unwrap_or_else(|error| panic!("No se pudo leer {path:?}: {error}"))
}

#[test]
fn merges_carnet_variants_across_partials() {
    let mut partial1 = parse_gradebook(&fixture("grades_p1_estructuras.xls")).unwrap();
    let mut partial2 = parse_gradebook(&fixture("grades_p2_estructuras.xls")).unwrap();

    partial1.records[0].carnet = "23-A0400-9999".to_string();
    partial2.records[0].carnet = "23-A0400-9999-A02".to_string();

    let course = CourseAnalysis::build(Some(&partial1), Some(&partial2), None, None);

    assert_eq!(course.class.student_count, 31);
    let student = course
        .students
        .iter()
        .find(|student| student.carnet == "23-A0400-9999-A02")
        .expect("el estudiante con cambio de carrera debe estar una sola vez");
    assert!(student.np1.is_some());
    assert!(student.np2.is_some());

    assert!(
        course
            .partial1
            .as_ref()
            .unwrap()
            .students
            .iter()
            .any(|item| item.carnet == "23-A0400-9999-A02")
    );
    assert!(
        course
            .partial2
            .as_ref()
            .unwrap()
            .students
            .iter()
            .any(|item| item.carnet == "23-A0400-9999-A02")
    );
}

#[test]
fn merges_carnet_variants_in_attendance() {
    let mut attendance1 =
        parse_attendance(&fixture("attendance_p1_estructuras.xls")).unwrap();
    let mut attendance2 =
        parse_attendance(&fixture("attendance_p2_estructuras.xls")).unwrap();

    attendance1.records[0].carnet = "23-A0400-9999".to_string();
    attendance2.records[0].carnet = "23-A0400-9999-A02".to_string();

    let course = CourseAnalysis::build(None, None, Some(&attendance1), Some(&attendance2));

    assert_eq!(course.class.student_count, 31);
    let student = course
        .students
        .iter()
        .find(|student| student.carnet == "23-A0400-9999-A02")
        .expect("el estudiante con cambio de carrera debe estar una sola vez");
    assert!(student.attendance_pct.is_some());

    assert!(
        course
            .attendance1
            .as_ref()
            .unwrap()
            .students
            .iter()
            .any(|item| item.carnet == "23-A0400-9999-A02")
    );
    assert!(
        course
            .attendance2
            .as_ref()
            .unwrap()
            .students
            .iter()
            .any(|item| item.carnet == "23-A0400-9999-A02")
    );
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
    assert!(!course.class.finals_are_definitive);
    assert!(
        course
            .students
            .iter()
            .all(|student| !student.final_is_definitive)
    );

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
    assert_eq!(first.points_needed_in_p2, Some(103.0));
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
fn evaluation_analytics_summarizes_concentration_and_alignment() {
    let gradebook = parse_gradebook(&fixture("grades_p2_estructuras.xls")).unwrap();
    let analytics =
        PartialEvaluationAnalytics::build(&gradebook, PartialStatus::Open, Some(100.0));

    assert_eq!(analytics.roster_size, 31);
    assert_eq!(analytics.weight_basis, WeightBasis::MaxScore);
    assert_eq!(analytics.observed_weight, 100.0);
    assert_eq!(analytics.pending_weight, Some(0.0));
    assert_eq!(analytics.data_status, DataStatus::Complete);

    let exam = analytics
        .evaluations
        .iter()
        .find(|evaluation| evaluation.name == "Examen")
        .unwrap();
    assert_eq!(exam.kind, EvaluationKind::Exam);
    assert_eq!(exam.role, EvaluationRole::Instrument);
    let exam_summary = analytics.exam.as_ref().unwrap();
    assert_eq!(exam_summary.source, ExamSource::Both);
    assert_eq!(exam_summary.weight, Some(30.0));
    assert_eq!(exam_summary.validity, Validity::Valid);
    assert!(
        exam_summary.gap_pct.unwrap() < 0.0,
        "el examen rinde por debajo del composite ordinario"
    );
    let concentration = exam.concentration.as_ref().unwrap();
    assert!((concentration.lost_points.unwrap() - 540.0).abs() < 1.0);
    assert!((concentration.share.unwrap() - 0.642).abs() < 0.01);
    assert!(concentration.share_ci.is_some());
    assert!(
        concentration.share_weight_range.is_none(),
        "sin pesos oficiales, la escala de máximos es la única plausible"
    );
    assert!(concentration.share_composition_range.is_some());
    assert!(concentration.share_bounds.is_none());

    let alignment = exam.alignment.as_ref().unwrap();
    assert_eq!(alignment.n, 31);
    assert!(alignment.rho.unwrap() < -0.5);
    assert!(alignment.loo_range.is_some());
    assert!(alignment.missingness_gap.is_none());

    assert_eq!(analytics.consistency.len(), 31);
    let first_consistency = analytics
        .consistency
        .iter()
        .find(|student| student.carnet == "24-A0201-0203")
        .unwrap();
    assert_eq!(first_consistency.evaluations_used, 6);
    assert_eq!(first_consistency.ordinary_count, 6);
    assert!((first_consistency.coverage - 1.0).abs() < 1e-9);
    assert!(first_consistency.sd_pct.is_some());
    assert!(first_consistency.sd_percentile.is_some());
    assert_ne!(first_consistency.band, ConsistencyBand::Unknown);
    assert_eq!(first_consistency.validity, Validity::Valid);

    let practice_two = analytics
        .evaluations
        .iter()
        .find(|evaluation| evaluation.name == "Práctica 2")
        .unwrap();
    let practice_alignment = practice_two.alignment.as_ref().unwrap();
    assert!(practice_alignment.rho.is_none());
    assert!(
        practice_alignment
            .notes
            .contains(&MetricNote::ZeroVariance)
    );

    let cec = analytics
        .evaluations
        .iter()
        .find(|evaluation| evaluation.name.contains("Docente"))
        .unwrap();
    assert_eq!(cec.role, EvaluationRole::Component);
    assert!(cec.concentration.is_none());
    assert!(cec.alignment.is_none());
}

#[test]
fn parser_marks_the_exam_as_an_institutional_identity() {
    let partial_one = parse_gradebook(&fixture("grades_p1_estructuras.xls")).unwrap();
    let partial_two = parse_gradebook(&fixture("grades_p2_estructuras.xls")).unwrap();

    assert!(
        partial_one
            .evaluations
            .iter()
            .all(|evaluation| evaluation.kind == EvaluationKind::Ordinary),
        "el parcial 1 no trae una columna de examen"
    );

    let exam = partial_two
        .evaluations
        .iter()
        .find(|evaluation| evaluation.name == "Examen")
        .unwrap();
    assert_eq!(exam.kind, EvaluationKind::Exam);
    assert!(
        partial_two
            .evaluations
            .iter()
            .filter(|evaluation| evaluation.name.starts_with("Práctica"))
            .all(|evaluation| evaluation.kind == EvaluationKind::Ordinary)
    );
}

#[test]
fn aggregate_only_exam_is_analyzed_without_an_instrument() {
    let roster = 10;
    let evaluations = vec![synthetic_evaluation("Práctica 1", Some(10.0))];
    let aggregates = vec![AggregateColumn {
        name: "EXA[30%]".to_string(),
        index: 1,
        kind: AggregateKind::Exa,
        weight_percent: Some(30.0),
    }];
    let records = (0..roster)
        .map(|index| GradeRecord {
            carnet: format!("{index}"),
            name: format!("Estudiante {index}"),
            email: None,
            program: None,
            grades: vec![GradeValue::Fraction {
                obtained: 8.0,
                total: 10.0,
            }],
            aggregates: vec![GradeValue::Numeric(15.0)],
        })
        .collect::<Vec<_>>();
    let gradebook = Gradebook {
        metadata: ClassMetadata::default(),
        evaluations,
        aggregates,
        records,
        warnings: Vec::new(),
    };

    let analytics =
        PartialEvaluationAnalytics::build(&gradebook, PartialStatus::Open, Some(100.0));
    let exam = analytics.exam.expect("el EXA oficial debe producir un examen");

    assert_eq!(exam.source, ExamSource::Aggregate);
    assert_eq!(exam.weight, Some(30.0));
    assert_eq!(exam.official_mean, Some(15.0));
    assert_eq!(exam.mean_pct, Some(50.0));
    assert_eq!(exam.ordinary_mean_pct, Some(80.0));
    assert_eq!(exam.gap_pct, Some(-30.0));
    assert!(exam.association.is_none());
    assert!(exam.notes.contains(&MetricNote::ExamWithoutInstrument));
}

#[test]
fn exam_association_uses_the_ordinary_composite() {
    let gradebook = parse_gradebook(&fixture("grades_p2_estructuras.xls")).unwrap();
    let analytics =
        PartialEvaluationAnalytics::build(&gradebook, PartialStatus::Open, Some(100.0));
    let exam = analytics.exam.as_ref().unwrap();
    let association = exam.association.as_ref().unwrap();

    assert_eq!(association.reference, "weighted_ordinary_evaluations");
    assert_eq!(association.n, 31);
    assert!(association.rho.unwrap() < -0.5);
}

#[test]
fn exam_identity_does_not_depend_on_the_name() {
    let mut named_exam_but_ordinary = partial_two_without_exam();
    named_exam_but_ordinary.evaluations[0].name = "Examen".to_string();
    assert!(
        !named_exam_but_ordinary.has_positive_exam_grade(),
        "una evaluación llamada Examen sin identidad Exam no cierra el parcial"
    );

    let mut exam_without_the_name = partial_two_without_exam();
    exam_without_the_name.evaluations[0].name = "Evaluación integradora".to_string();
    exam_without_the_name.evaluations[0].kind = EvaluationKind::Exam;
    assert!(
        exam_without_the_name.has_positive_exam_grade(),
        "la identidad Exam cierra el parcial aunque el nombre no diga Examen"
    );
}

#[test]
fn projection_distinguishes_risk_bands() {
    let p1 = parse_gradebook(&fixture("grades_p1_estructuras.xls")).unwrap();
    let p2 = parse_gradebook(&fixture("grades_p2_estructuras.xls")).unwrap();
    let course = CourseAnalysis::build(Some(&p1), Some(&p2), None, None);

    let partial1 =
        PartialEvaluationAnalytics::build(&p1, PartialStatus::Closed, Some(60.0));
    let partial2 =
        PartialEvaluationAnalytics::build(&p2, PartialStatus::Open, Some(135.0));
    let projection = build_projection(&course, Some(&partial1), &partial2).unwrap();

    assert_eq!(projection.partial1_status, PartialStatus::Closed);
    assert_eq!(projection.partial2_status, PartialStatus::Open);
    assert_eq!(projection.pending_weight, Some(35.0));

    let first = projection
        .students
        .iter()
        .find(|student| student.carnet == "24-A0201-0203")
        .unwrap();
    assert_eq!(first.need_remaining, Some(31.0));
    assert_eq!(first.remaining_min, Some(0.0));
    assert_eq!(first.remaining_max, Some(35.0));
    assert_eq!(first.status, ProjectionStatus::Risky);
    assert!((first.required_rate_low.unwrap() - 31.0 / 35.0).abs() < 1e-9);
    assert!(first.required_rate_high.is_none());
    assert!(
        first.required_percentile.is_none(),
        "un parcial con puntos pendientes no sirve como referencia percentil"
    );
    assert_eq!(first.scenarios.len(), 4);
    let threshold = first
        .scenarios
        .iter()
        .find(|scenario| scenario.kind == pna_lib::domain::ScenarioKind::Threshold)
        .unwrap();
    assert!(threshold.np2_final.is_none());
    assert_eq!(threshold.passed, Some(false));
    let central = first
        .scenarios
        .iter()
        .find(|scenario| scenario.kind == pna_lib::domain::ScenarioKind::Central)
        .unwrap();
    assert!(central.np2_final.is_some());
    assert!(central.provisional);

    assert!(
        projection
            .students
            .iter()
            .any(|student| student.status == ProjectionStatus::Impossible)
    );
}

#[test]
fn projection_percentile_uses_a_complete_second_partial() {
    let p1 = parse_gradebook(&fixture("grades_p1_estructuras.xls")).unwrap();
    let p2 = parse_gradebook(&fixture("grades_p2_estructuras.xls")).unwrap();
    let course = CourseAnalysis::build(Some(&p1), Some(&p2), None, None);

    let partial1 =
        PartialEvaluationAnalytics::build(&p1, PartialStatus::Closed, Some(60.0));
    let partial2 =
        PartialEvaluationAnalytics::build(&p2, PartialStatus::Open, Some(100.0));
    let projection = build_projection(&course, Some(&partial1), &partial2).unwrap();

    let first = projection
        .students
        .iter()
        .find(|student| student.carnet == "24-A0201-0203")
        .unwrap();
    let percentile = first.required_percentile.expect("debe haber percentil");
    assert!((0.0..=100.0).contains(&percentile));
    assert_eq!(first.percentile_n, 31);
    assert!(first.percentile_provisional);
    assert!(
        first.scenarios.is_empty(),
        "sin puntos restantes no hay escenarios de cierre"
    );

    let partial2_closed =
        PartialEvaluationAnalytics::build(&p2, PartialStatus::Closed, Some(100.0));
    let projection = build_projection(&course, Some(&partial1), &partial2_closed).unwrap();
    let first = projection
        .students
        .iter()
        .find(|student| student.carnet == "24-A0201-0203")
        .unwrap();
    assert!(!first.percentile_provisional);
}

#[test]
fn pending_evaluations_add_uncertainty_bounds() {
    let gradebook = parse_gradebook(&fixture("grades_p1_estructuras.xls")).unwrap();
    let analytics =
        PartialEvaluationAnalytics::build(&gradebook, PartialStatus::Open, Some(100.0));

    assert_eq!(analytics.observed_weight, 60.0);
    assert_eq!(analytics.pending_weight, Some(40.0));
    assert_eq!(analytics.data_status, DataStatus::Partial);

    let consistency = analytics
        .consistency
        .iter()
        .find(|student| student.carnet == "24-A0201-0203")
        .unwrap();
    assert_eq!(consistency.validity, Validity::Provisional);
    assert!(
        consistency
            .notes
            .contains(&MetricNote::PendingEvaluations)
    );

    let practice = analytics
        .evaluations
        .iter()
        .find(|evaluation| evaluation.name == "Práctica 6")
        .unwrap();
    let concentration = practice.concentration.as_ref().unwrap();
    let bounds = concentration.share_bounds.expect("debe haber cotas");
    assert!(bounds.low < bounds.high);
    assert!(
        concentration
            .notes
            .contains(&MetricNote::PendingEvaluations)
    );

    let closed =
        PartialEvaluationAnalytics::build(&gradebook, PartialStatus::Closed, Some(60.0));
    assert_eq!(closed.pending_weight, Some(0.0));
    assert_eq!(closed.data_status, DataStatus::Complete);
}

#[test]
fn unknown_structure_is_marked() {
    let gradebook = parse_gradebook(&fixture("grades_p1_estructuras.xls")).unwrap();
    let analytics = PartialEvaluationAnalytics::build(&gradebook, PartialStatus::Open, None);

    assert_eq!(analytics.data_status, DataStatus::Unknown);
    assert!(analytics.pending_weight.is_none());

    let practice = analytics
        .evaluations
        .iter()
        .find(|evaluation| evaluation.name == "Práctica 1")
        .unwrap();
    assert!(
        practice
            .concentration
            .as_ref()
            .unwrap()
            .notes
            .contains(&MetricNote::StructureUnknown)
    );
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

fn synthetic_evaluation(name: &str, max_score: Option<f64>) -> EvaluationColumn {
    synthetic_evaluation_with_kind(name, max_score, EvaluationKind::Ordinary)
}

fn synthetic_exam(name: &str, max_score: Option<f64>) -> EvaluationColumn {
    synthetic_evaluation_with_kind(name, max_score, EvaluationKind::Exam)
}

fn synthetic_evaluation_with_kind(
    name: &str,
    max_score: Option<f64>,
    kind: EvaluationKind,
) -> EvaluationColumn {
    EvaluationColumn {
        name: name.to_string(),
        index: 0,
        kind,
        max_score,
        max_score_source: MaxScoreSource::Fraction,
        weight_percent: None,
    }
}

fn synthetic_gradebook(
    evaluations: Vec<EvaluationColumn>,
    grades: Vec<GradeValue>,
) -> Gradebook {
    Gradebook {
        metadata: ClassMetadata::default(),
        evaluations,
        aggregates: Vec::new(),
        records: vec![GradeRecord {
            carnet: "1".to_string(),
            name: "Estudiante".to_string(),
            email: None,
            program: None,
            grades,
            aggregates: Vec::new(),
        }],
        warnings: Vec::new(),
    }
}

fn partial_one(exam_score: f64) -> Gradebook {
    synthetic_gradebook(
        vec![
            synthetic_evaluation("Práctica 1", Some(10.0)),
            synthetic_evaluation("Práctica 2", Some(10.0)),
            synthetic_evaluation("Práctica 3", Some(10.0)),
            synthetic_evaluation("Práctica 4", Some(10.0)),
            synthetic_evaluation("Práctica 5", Some(5.0)),
            synthetic_evaluation("Práctica 6", Some(15.0)),
            synthetic_exam("Examen", Some(30.0)),
            synthetic_evaluation("Evaluación Docente", Some(10.0)),
        ],
        vec![
            GradeValue::Fraction { obtained: 10.0, total: 10.0 },
            GradeValue::Fraction { obtained: 10.0, total: 10.0 },
            GradeValue::Fraction { obtained: 10.0, total: 10.0 },
            GradeValue::Fraction { obtained: 10.0, total: 10.0 },
            GradeValue::Fraction { obtained: 5.0, total: 5.0 },
            GradeValue::Fraction { obtained: 15.0, total: 15.0 },
            GradeValue::Fraction { obtained: exam_score, total: 30.0 },
            GradeValue::Fraction { obtained: 8.0, total: 10.0 },
        ],
    )
}

fn partial_two_without_exam() -> Gradebook {
    synthetic_gradebook(
        vec![
            synthetic_evaluation("Práctica 1", Some(10.0)),
            synthetic_evaluation("Práctica 2", Some(10.0)),
            synthetic_evaluation("Práctica 3", Some(10.0)),
            synthetic_evaluation("Práctica 4", Some(15.0)),
            synthetic_evaluation("Evaluación Docente", Some(10.0)),
        ],
        vec![
            GradeValue::Fraction { obtained: 10.0, total: 10.0 },
            GradeValue::Fraction { obtained: 10.0, total: 10.0 },
            GradeValue::Fraction { obtained: 9.0, total: 10.0 },
            GradeValue::Fraction { obtained: 0.0, total: 15.0 },
            GradeValue::NotRecorded,
        ],
    )
}

#[test]
fn partial_closes_only_with_a_positive_exam_grade() {
    assert!(partial_one(20.0).has_positive_exam_grade());
    assert!(!partial_one(0.0).has_positive_exam_grade());
    assert!(!partial_two_without_exam().has_positive_exam_grade());
}

#[test]
fn p1_projection_includes_pending_p1_and_p2_points() {
    let p1 = parse_gradebook(&fixture("grades_p1_estructuras.xls")).unwrap();
    let course = CourseAnalysis::build(Some(&p1), None, None, None);

    let open =
        PartialEvaluationAnalytics::build(&p1, PartialStatus::Open, Some(100.0));
    assert_eq!(
        course.partial1.as_ref().unwrap().class.evaluated_total,
        open.evaluated_weight,
        "el rendimiento y la proyección deben compartir el mismo denominador evaluado"
    );
    let projection = build_p1_projection(&course, &open).unwrap();
    assert_eq!(projection.phase, ProjectionPhase::Partial1);
    assert_eq!(projection.partial2_status, PartialStatus::Open);

    let first = projection
        .students
        .iter()
        .find(|student| student.carnet == "24-A0201-0203")
        .unwrap();
    assert_eq!(first.np1, Some(36.0));
    assert_eq!(first.np2_current, None);
    assert_eq!(first.need_remaining, Some(103.0));
    assert!(
        first.remaining_max.unwrap() >= 140.0,
        "la proyección abierta debe incluir los 40 puntos pendientes de P1 y los 100 de P2"
    );
    assert!(first.remaining_min.unwrap() >= 100.0);
    assert_eq!(first.status, ProjectionStatus::Conditional);

    let closed =
        PartialEvaluationAnalytics::build(&p1, PartialStatus::Closed, Some(60.0));
    let projection = build_p1_projection(&course, &closed).unwrap();
    let first = projection
        .students
        .iter()
        .find(|student| student.carnet == "24-A0201-0203")
        .unwrap();
    assert_eq!(first.remaining_max, Some(100.0));
    assert_eq!(first.status, ProjectionStatus::Impossible);
}

#[test]
fn projection_uses_100_points_and_reports_remaining_points() {
    let p1 = partial_one(20.0);
    let p2 = partial_two_without_exam();
    let course = CourseAnalysis::build(Some(&p1), Some(&p2), None, None);

    let partial1 =
        PartialEvaluationAnalytics::build(&p1, PartialStatus::Closed, Some(100.0));
    let partial2 = PartialEvaluationAnalytics::build(&p2, PartialStatus::Open, Some(100.0));
    assert_eq!(partial1.observed_weight, 100.0);
    assert_eq!(partial1.pending_weight, Some(0.0));
    assert_eq!(partial2.observed_weight, 55.0);
    assert_eq!(partial2.pending_weight, Some(45.0));

    let projection = build_projection(&course, Some(&partial1), &partial2).unwrap();
    let student = projection.students.first().unwrap();

    assert_eq!(student.np1, Some(88.0));
    assert_eq!(student.np2_current, Some(29.0));
    assert_eq!(student.np2_evaluated, Some(45.0));
    assert_eq!(student.np2_lost, Some(16.0));
    assert_eq!(student.np2_max_achievable, Some(84.0));
    assert_eq!(student.need_remaining, Some(22.0));
    assert_eq!(student.remaining_min, Some(10.0));
    assert_eq!(student.remaining_max, Some(55.0));
    assert!((student.required_rate_low.unwrap() - 22.0 / 55.0).abs() < 1e-9);
    assert_eq!(student.status, ProjectionStatus::Feasible);

    let threshold = student
        .scenarios
        .iter()
        .find(|scenario| scenario.kind == pna_lib::domain::ScenarioKind::Threshold)
        .unwrap();
    assert_eq!(threshold.np2_final, Some(51.0));
    assert_eq!(threshold.final_grade, Some(70.0));
    assert_eq!(threshold.passed, Some(true));
    assert!((threshold.rate.unwrap() - 22.0 / 55.0).abs() < 1e-9);
}

#[test]
fn analysis_dataset_serializes_normalized_scores_and_profiles() {
    let p1 = parse_gradebook(&fixture("grades_p1_estructuras.xls")).unwrap();
    let p2 = parse_gradebook(&fixture("grades_p2_estructuras.xls")).unwrap();
    let course = CourseAnalysis::build(Some(&p1), Some(&p2), None, None);

    let partial1 =
        PartialEvaluationAnalytics::build(&p1, PartialStatus::Closed, Some(100.0));
    let partial2 = PartialEvaluationAnalytics::build(&p2, PartialStatus::Open, Some(100.0));
    let projection = build_projection(&course, Some(&partial1), &partial2);
    let analytics = ClassAnalytics {
        partial1: Some(partial1),
        partial2: Some(partial2),
        projection,
    };

    let dataset = build_analysis_dataset(&course, &analytics, Some(&p1), Some(&p2));

    assert_eq!(dataset.students.len(), course.class.student_count);
    assert_eq!(
        dataset.evaluations.len(),
        p1.evaluations.len() + p2.evaluations.len()
    );
    assert_eq!(
        dataset.scores.len(),
        p1.records.len() * p1.evaluations.len()
            + p2.records.len() * p2.evaluations.len()
    );
    assert_eq!(dataset.profiles.len(), course.class.student_count);
    assert_eq!(dataset.evidence.student_count, course.class.student_count);
    assert!(dataset.projections.is_some());
    assert_eq!(
        dataset
            .partials
            .partial1
            .as_ref()
            .map(|partial| partial.status),
        Some(PartialStatus::Closed)
    );
    assert_eq!(
        dataset
            .partials
            .partial2
            .as_ref()
            .map(|partial| partial.status),
        Some(PartialStatus::Open)
    );

    let profile_with_ordinary = dataset
        .profiles
        .iter()
        .find(|profile| {
            profile
                .partial1
                .as_ref()
                .and_then(|partial| partial.ordinary_pct)
                .is_some()
        })
        .expect("al menos un estudiante con evaluaciones ordinarias en P1");
    assert!(profile_with_ordinary
        .partial1
        .as_ref()
        .unwrap()
        .ordinary_pct
        .is_some());

    let profile_with_context = dataset
        .profiles
        .iter()
        .find(|profile| {
            profile
                .partial2
                .as_ref()
                .and_then(|partial| partial.context_gap)
                .is_some()
        })
        .expect("al menos un estudiante con ordinario y examen en P2");
    let partial = profile_with_context.partial2.as_ref().unwrap();
    assert!(partial.ordinary_pct.is_some());
    assert!(partial.exam_pct.is_some());
    assert!(partial.context_gap.is_some());

    let evidence = dataset.evidence.partial2.as_ref().unwrap();
    assert_eq!(evidence.roster_size, p2.records.len());
    assert!(evidence.profiles_with_ordinary > 0);
    assert!(evidence.profiles_with_context_gap > 0);
}
