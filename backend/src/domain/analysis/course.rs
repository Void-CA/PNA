use serde::{Deserialize, Serialize};

use crate::domain::attendance::model::{AttendanceRecord, AttendanceSheet};
use crate::domain::carnet::{carnet_identity, carnet_segments, clean_carnet};
use crate::domain::grades::model::{GradeRecord, Gradebook};
use crate::domain::grades::rules::{
    AcademicStatus, GradeSource, course_result, course_status_for_result, mathematically_possible,
    points_needed_in_p2,
};
use crate::domain::parsing::metadata::ClassMetadata;

use std::collections::HashMap;

use super::attendance::{AttendanceAnalysis, AttendanceRight, worst_attendance_right};
use super::partial::{PartialAnalysis, StudentPartialSummary};
use super::stats::{compute_dense_tops, compute_percentiles, mean};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CourseStudentSummary {
    pub carnet: String,
    pub name: String,
    pub program: Option<String>,
    pub np1: Option<f64>,
    pub np2: Option<f64>,
    pub final_grade: Option<f64>,
    /// `true` solo cuando ambos parciales están cerrados. Una nota final
    /// calculada con un parcial abierto es acumulada, no definitiva.
    pub final_is_definitive: bool,
    /// Posición por nota final. Los empates comparten el mismo top.
    pub final_top: Option<u32>,
    /// Percentil de la nota final dentro del grupo. Los empates comparten valor.
    pub final_percentile: Option<f64>,
    pub passed: Option<bool>,
    pub points_needed_in_p2: Option<f64>,
    pub mathematically_possible: Option<bool>,
    /// Resultado definitivo del curso. `InProgress` mientras falte la nota final.
    pub outcome: AcademicStatus,
    pub attendance_right: AttendanceRight,
    pub official_final: Option<f64>,
    pub computed_final: Option<f64>,
    pub final_source: GradeSource,
    /// Diferencia entre la nota final oficial y la calculada.
    pub final_discrepancy: Option<f64>,
    pub attendance_pct: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CourseClassSummary {
    pub student_count: usize,
    pub partial1_students: usize,
    pub partial2_students: usize,
    pub approved_count: usize,
    pub failed_count: usize,
    pub in_progress_count: usize,
    pub attendance_right_lost_count: usize,
    pub average_final: Option<f64>,
    pub finals_are_definitive: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CourseAnalysis {
    pub metadata: ClassMetadata,
    pub partial1: Option<PartialAnalysis>,
    pub partial2: Option<PartialAnalysis>,
    pub attendance1: Option<AttendanceAnalysis>,
    pub attendance2: Option<AttendanceAnalysis>,
    pub students: Vec<CourseStudentSummary>,
    pub class: CourseClassSummary,
}

impl CourseAnalysis {
    pub fn build(
        partial1: Option<&Gradebook>,
        partial2: Option<&Gradebook>,
        attendance1: Option<&AttendanceSheet>,
        attendance2: Option<&AttendanceSheet>,
    ) -> Self {
        let mut partial1 = partial1.cloned();
        let mut partial2 = partial2.cloned();
        let mut attendance1 = attendance1.cloned();
        let mut attendance2 = attendance2.cloned();

        normalize_carnets(
            partial1.as_mut(),
            partial2.as_mut(),
            attendance1.as_mut(),
            attendance2.as_mut(),
        );

        let analysis1 = partial1.as_ref().map(PartialAnalysis::from);
        let analysis2 = partial2.as_ref().map(PartialAnalysis::from);
        let attendance_analysis1 = attendance1.as_ref().map(AttendanceAnalysis::from);
        let attendance_analysis2 = attendance2.as_ref().map(AttendanceAnalysis::from);

        let metadata = partial1
            .as_ref()
            .map(|partial| partial.metadata.clone())
            .or_else(|| partial2.as_ref().map(|partial| partial.metadata.clone()))
            .or_else(|| {
                attendance1
                    .as_ref()
                    .map(|attendance| attendance.metadata.clone())
            })
            .or_else(|| {
                attendance2
                    .as_ref()
                    .map(|attendance| attendance.metadata.clone())
            })
            .unwrap_or_default();

        let mut students: Vec<CourseStudentSummary> = Vec::new();

        for analysis in [analysis1.as_ref(), analysis2.as_ref()]
            .into_iter()
            .flatten()
        {
            for student in &analysis.students {
                upsert_course_student(
                    &mut students,
                    &student.carnet,
                    &student.name,
                    student.program.clone(),
                );
            }
        }

        for analysis in [attendance_analysis1.as_ref(), attendance_analysis2.as_ref()]
            .into_iter()
            .flatten()
        {
            for student in &analysis.students {
                upsert_course_student(
                    &mut students,
                    &student.carnet,
                    &student.name,
                    student.program.clone(),
                );
            }
        }

        for student in &mut students {
            let first = analysis1
                .as_ref()
                .and_then(|analysis| find_student(&analysis.students, &student.carnet));
            let second = analysis2
                .as_ref()
                .and_then(|analysis| find_student(&analysis.students, &student.carnet));

            if let Some(first) = first {
                student.np1 = Some(first.np);
            }
            if let Some(second) = second {
                student.np2 = Some(second.np);
            }

            let official_final = first
                .and_then(|student| student.official_final)
                .or_else(|| second.and_then(|student| student.official_final));
            let result = course_result(student.np1, student.np2, official_final);

            student.final_grade = result.final_grade;
            student.official_final = result.official_final;
            student.computed_final = result.computed_final;
            student.final_source = result.source;
            student.final_discrepancy = result.discrepancy;
            student.passed = result.passed;
            student.points_needed_in_p2 = student.np1.map(points_needed_in_p2);
            student.mathematically_possible = student.np1.map(mathematically_possible);
            student.outcome = course_status_for_result(&result);
            student.attendance_right = combined_attendance_right(
                attendance_analysis1.as_ref(),
                attendance_analysis2.as_ref(),
                &student.carnet,
            );

            student.attendance_pct = combined_attendance(
                attendance_analysis1.as_ref(),
                attendance_analysis2.as_ref(),
                &student.carnet,
            );
        }

        students.sort_by(|a, b| {
            b.final_grade
                .unwrap_or(-1.0)
                .partial_cmp(&a.final_grade.unwrap_or(-1.0))
                .unwrap_or(std::cmp::Ordering::Equal)
        });

        let finals = students
            .iter()
            .filter_map(|student| student.final_grade)
            .collect::<Vec<_>>();
        let final_tops = compute_dense_tops(&finals);
        let final_percentiles = compute_percentiles(&finals);
        for ((student, top), percentile) in students
            .iter_mut()
            .filter(|student| student.final_grade.is_some())
            .zip(final_tops)
            .zip(final_percentiles)
        {
            student.final_top = Some(top);
            student.final_percentile = percentile;
        }

        let class = CourseClassSummary {
            student_count: students.len(),
            partial1_students: analysis1
                .as_ref()
                .map(|analysis| analysis.students.len())
                .unwrap_or(0),
            partial2_students: analysis2
                .as_ref()
                .map(|analysis| analysis.students.len())
                .unwrap_or(0),
            approved_count: students
                .iter()
                .filter(|student| student.passed == Some(true))
                .count(),
            failed_count: students
                .iter()
                .filter(|student| student.passed == Some(false))
                .count(),
            in_progress_count: students
                .iter()
                .filter(|student| student.final_grade.is_none())
                .count(),
            attendance_right_lost_count: students
                .iter()
                .filter(|student| student.attendance_right == AttendanceRight::Lost)
                .count(),
            average_final: mean(&finals),
            finals_are_definitive: false,
        };

        Self {
            metadata,
            partial1: analysis1,
            partial2: analysis2,
            attendance1: attendance_analysis1,
            attendance2: attendance_analysis2,
            students,
            class,
        }
    }

    /// Marca el resultado como definitivo cuando ambos parciales están cerrados.
    /// El valor y su procedencia no cambian: solo se declara su carácter final.
    pub fn set_definitive(&mut self, definitive: bool) {
        self.class.finals_are_definitive = definitive;
        for student in &mut self.students {
            student.final_is_definitive = definitive;
        }
    }
}

fn normalize_carnets(
    mut partial1: Option<&mut Gradebook>,
    mut partial2: Option<&mut Gradebook>,
    mut attendance1: Option<&mut AttendanceSheet>,
    mut attendance2: Option<&mut AttendanceSheet>,
) {
    let mut display: HashMap<String, String> = HashMap::new();

    if let Some(gradebook) = partial1.as_ref() {
        for record in &gradebook.records {
            register_display_carnet(&mut display, &record.carnet);
        }
    }
    if let Some(gradebook) = partial2.as_ref() {
        for record in &gradebook.records {
            register_display_carnet(&mut display, &record.carnet);
        }
    }
    if let Some(attendance) = attendance1.as_ref() {
        for record in &attendance.records {
            register_display_carnet(&mut display, &record.carnet);
        }
    }
    if let Some(attendance) = attendance2.as_ref() {
        for record in &attendance.records {
            register_display_carnet(&mut display, &record.carnet);
        }
    }

    if let Some(gradebook) = partial1.as_mut() {
        normalize_gradebook(gradebook, &display);
    }
    if let Some(gradebook) = partial2.as_mut() {
        normalize_gradebook(gradebook, &display);
    }
    if let Some(attendance) = attendance1.as_mut() {
        normalize_attendance(attendance, &display);
    }
    if let Some(attendance) = attendance2.as_mut() {
        normalize_attendance(attendance, &display);
    }
}

fn register_display_carnet(display: &mut HashMap<String, String>, carnet: &str) {
    let base = carnet_identity(carnet);
    let candidate = clean_carnet(carnet);
    let should_replace = display
        .get(&base)
        .is_none_or(|current| carnet_segments(&candidate) >= carnet_segments(current));

    if should_replace {
        display.insert(base, candidate);
    }
}

fn normalize_gradebook(gradebook: &mut Gradebook, display: &HashMap<String, String>) {
    for record in &mut gradebook.records {
        if let Some(carnet) = display.get(&carnet_identity(&record.carnet)) {
            record.carnet = carnet.clone();
        }
    }

    dedupe_records(
        &mut gradebook.records,
        |record: &GradeRecord| record.carnet.clone(),
        |record: &GradeRecord| {
            record
                .grades
                .iter()
                .filter(|grade| grade.is_applied())
                .count()
                + record
                    .aggregates
                    .iter()
                    .filter(|grade| grade.is_applied())
                    .count()
        },
    );
}

fn normalize_attendance(attendance: &mut AttendanceSheet, display: &HashMap<String, String>) {
    for record in &mut attendance.records {
        if let Some(carnet) = display.get(&carnet_identity(&record.carnet)) {
            record.carnet = carnet.clone();
        }
    }

    dedupe_records(
        &mut attendance.records,
        |record: &AttendanceRecord| record.carnet.clone(),
        |record: &AttendanceRecord| {
            record
                .states
                .iter()
                .filter(|state| state.is_recorded())
                .count()
        },
    );
}

fn dedupe_records<T>(
    records: &mut Vec<T>,
    key: impl Fn(&T) -> String,
    score: impl Fn(&T) -> usize,
) {
    let mut positions: HashMap<String, usize> = HashMap::new();
    let mut deduped: Vec<T> = Vec::with_capacity(records.len());

    for record in records.drain(..) {
        let record_key = key(&record);
        if let Some(&index) = positions.get(&record_key) {
            if score(&record) >= score(&deduped[index]) {
                deduped[index] = record;
            }
        } else {
            positions.insert(record_key, deduped.len());
            deduped.push(record);
        }
    }

    *records = deduped;
}

fn upsert_course_student(
    students: &mut Vec<CourseStudentSummary>,
    carnet: &str,
    name: &str,
    program: Option<String>,
) {
    if let Some(student) = find_student_mut(students, carnet) {
        if student.name.is_empty() && !name.is_empty() {
            student.name = name.to_string();
        }
        if student.program.is_none() {
            student.program = program;
        }
        return;
    }

    students.push(CourseStudentSummary {
        carnet: carnet.to_string(),
        name: name.to_string(),
        program,
        np1: None,
        np2: None,
        final_grade: None,
        final_is_definitive: false,
        final_top: None,
        final_percentile: None,
        passed: None,
        points_needed_in_p2: None,
        mathematically_possible: None,
        outcome: AcademicStatus::InProgress,
        attendance_right: AttendanceRight::NoData,
        official_final: None,
        computed_final: None,
        final_source: GradeSource::Missing,
        final_discrepancy: None,
        attendance_pct: None,
    });
}

fn find_student<'a>(
    students: &'a [StudentPartialSummary],
    carnet: &str,
) -> Option<&'a StudentPartialSummary> {
    students.iter().find(|student| student.carnet == carnet)
}

fn find_student_mut<'a>(
    students: &'a mut [CourseStudentSummary],
    carnet: &str,
) -> Option<&'a mut CourseStudentSummary> {
    students.iter_mut().find(|student| student.carnet == carnet)
}

fn combined_attendance_right(
    first: Option<&AttendanceAnalysis>,
    second: Option<&AttendanceAnalysis>,
    carnet: &str,
) -> AttendanceRight {
    worst_attendance_right(
        [first, second]
            .into_iter()
            .flatten()
            .filter_map(|analysis| {
                analysis
                    .students
                    .iter()
                    .find(|student| student.carnet == carnet)
                    .map(|student| student.right)
            }),
    )
}

fn combined_attendance(
    first: Option<&AttendanceAnalysis>,
    second: Option<&AttendanceAnalysis>,
    carnet: &str,
) -> Option<f64> {
    let mut present = 0;
    let mut recorded = 0;

    for analysis in [first, second].into_iter().flatten() {
        if let Some(student) = analysis
            .students
            .iter()
            .find(|student| student.carnet == carnet)
        {
            present += student.present;
            recorded += student.present + student.absent + student.justified + student.other;
        }
    }

    if recorded > 0 {
        Some(present as f64 / recorded as f64 * 100.0)
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::grades::model::{
        EvaluationColumn, EvaluationKind, GradeValue, MaxScoreSource,
    };

    fn gradebook(scores: &[(&str, f64)]) -> Gradebook {
        Gradebook {
            metadata: ClassMetadata::default(),
            evaluations: vec![EvaluationColumn {
                name: "Práctica".to_string(),
                index: 0,
                kind: EvaluationKind::Ordinary,
                max_score: Some(10.0),
                max_score_source: MaxScoreSource::Fraction,
                weight_percent: Some(100.0),
            }],
            aggregates: Vec::new(),
            records: scores
                .iter()
                .map(|(carnet, score)| GradeRecord {
                    carnet: (*carnet).to_string(),
                    name: format!("Estudiante {carnet}"),
                    email: None,
                    program: None,
                    grades: vec![GradeValue::Fraction {
                        obtained: *score,
                        total: 10.0,
                    }],
                    aggregates: Vec::new(),
                })
                .collect(),
            warnings: Vec::new(),
        }
    }

    #[test]
    fn final_top_shares_ties_between_equal_final_grades() {
        let first = gradebook(&[("1", 10.0), ("2", 10.0), ("3", 7.0)]);
        let second = gradebook(&[("1", 10.0), ("2", 10.0), ("3", 7.0)]);

        let analysis = CourseAnalysis::build(Some(&first), Some(&second), None, None);
        let student = |carnet: &str| {
            analysis
                .students
                .iter()
                .find(|student| student.carnet == carnet)
                .expect("el estudiante debe existir")
        };

        assert_eq!(student("1").final_top, Some(1));
        assert_eq!(student("2").final_top, Some(1));
        assert_eq!(student("3").final_top, Some(2));
        assert_eq!(student("1").final_percentile, Some(100.0));
        assert_eq!(student("3").final_percentile, Some(0.0));
    }
}
