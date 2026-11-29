use serde::{Deserialize, Serialize};

use crate::domain::attendance::model::{AttendanceState, ParsedAttendance};
use crate::domain::grades::model::{GradeValue, ParseWarning, ParsedGradebook};
use crate::domain::grades::rules::{
    AcademicStatus, PASSING_SCORE, course_status, final_grade, mathematically_possible,
    partial_status, points_needed_in_p2,
};
use crate::domain::parsing::metadata::ClassMetadata;

pub const ATTENDANCE_RISK_THRESHOLD: f64 = 80.0;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EvaluationSummary {
    pub id: String,
    pub name: String,
    pub position: usize,
    pub max_score: Option<f64>,
    pub weight_percent: Option<f64>,
    pub average: Option<f64>,
    pub std_dev: Option<f64>,
    pub highest_score: Option<f64>,
    pub lowest_score: Option<f64>,
    pub evaluated_count: usize,
    pub missing_count: usize,
    pub applied: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StudentPartialSummary {
    pub carnet: String,
    pub name: String,
    pub email: Option<String>,
    pub program: Option<String>,
    pub np: f64,
    pub official_np: Option<f64>,
    pub computed_np: f64,
    pub declared_total: f64,
    pub grades: Vec<GradeValue>,
    pub lost_points: Option<f64>,
    pub progress_pct: Option<f64>,
    pub percentile: Option<f64>,
    pub status: AcademicStatus,
    pub official_final: Option<f64>,
    pub points_needed_in_p2: f64,
    pub mathematically_possible: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PartialClassSummary {
    pub student_count: usize,
    pub evaluation_count: usize,
    pub declared_total: f64,
    pub overall_average: Option<f64>,
    pub overall_std_dev: Option<f64>,
    pub approved_count: usize,
    pub failed_count: usize,
    pub on_track_count: usize,
    pub warning_count: usize,
    pub critical_count: usize,
    pub in_progress_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PartialAnalysis {
    pub metadata: ClassMetadata,
    pub evaluations: Vec<EvaluationSummary>,
    pub students: Vec<StudentPartialSummary>,
    pub class: PartialClassSummary,
    pub warnings: Vec<ParseWarning>,
}

impl From<&ParsedGradebook> for PartialAnalysis {
    fn from(gradebook: &ParsedGradebook) -> Self {
        let declared_total = gradebook.declared_total();
        let mut percentiles = compute_percentiles(
            &gradebook
                .records
                .iter()
                .map(|record| gradebook.np(record))
                .collect::<Vec<_>>(),
        );

        let mut students = gradebook
            .records
            .iter()
            .enumerate()
            .map(|(index, record)| {
                let np = gradebook.np(record);
                let official_np = gradebook.official_np(record);
                let computed_np = gradebook.computed_np(record);
                let lost_points = if declared_total > 0.0 {
                    Some((declared_total - np).max(0.0))
                } else {
                    None
                };
                let progress_pct = if declared_total > 0.0 {
                    Some(np / declared_total * 100.0)
                } else {
                    None
                };

                let applied = record.grades.iter().any(GradeValue::is_applied);

                StudentPartialSummary {
                    carnet: record.carnet.clone(),
                    name: record.name.clone(),
                    email: record.email.clone(),
                    program: record.program.clone(),
                    np,
                    official_np,
                    computed_np,
                    declared_total,
                    grades: record.grades.clone(),
                    lost_points,
                    progress_pct,
                    percentile: percentiles[index].take(),
                    status: if applied {
                        partial_status(np, declared_total)
                    } else {
                        AcademicStatus::InProgress
                    },
                    official_final: gradebook.official_final(record),
                    points_needed_in_p2: points_needed_in_p2(np),
                    mathematically_possible: mathematically_possible(np),
                }
            })
            .collect::<Vec<_>>();

        let evaluations = gradebook
            .evaluations
            .iter()
            .enumerate()
            .map(|(position, evaluation)| {
                let scores = gradebook
                    .records
                    .iter()
                    .filter_map(|record| record.grades.get(position))
                    .filter_map(GradeValue::raw_score)
                    .collect::<Vec<_>>();

                EvaluationSummary {
                    id: format!("eval-{position}"),
                    name: evaluation.name.clone(),
                    position,
                    max_score: evaluation.max_score,
                    weight_percent: evaluation.weight_percent,
                    average: mean(&scores),
                    std_dev: sample_std_dev(&scores),
                    highest_score: scores
                        .iter()
                        .copied()
                        .reduce(|current, value| current.max(value)),
                    lowest_score: scores
                        .iter()
                        .copied()
                        .reduce(|current, value| current.min(value)),
                    evaluated_count: scores.len(),
                    missing_count: gradebook.records.len().saturating_sub(scores.len()),
                    applied: !scores.is_empty(),
                }
            })
            .collect::<Vec<_>>();

        let np_values = students
            .iter()
            .map(|student| student.np)
            .collect::<Vec<_>>();
        let class = PartialClassSummary {
            student_count: students.len(),
            evaluation_count: evaluations.len(),
            declared_total,
            overall_average: mean(&np_values),
            overall_std_dev: sample_std_dev(&np_values),
            approved_count: count_status(&students, AcademicStatus::Approved),
            failed_count: count_status(&students, AcademicStatus::Failed),
            on_track_count: count_status(&students, AcademicStatus::OnTrack),
            warning_count: count_status(&students, AcademicStatus::Warning),
            critical_count: count_status(&students, AcademicStatus::Critical),
            in_progress_count: count_status(&students, AcademicStatus::InProgress),
        };

        // Ordenar por nota descendente deja una vista más útil en el frontend.
        students.sort_by(|a, b| b.np.partial_cmp(&a.np).unwrap_or(std::cmp::Ordering::Equal));

        Self {
            metadata: gradebook.metadata.clone(),
            evaluations,
            students,
            class,
            warnings: gradebook.warnings.clone(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttendanceStudentSummary {
    pub carnet: String,
    pub name: String,
    pub program: Option<String>,
    pub present: usize,
    pub absent: usize,
    pub justified: usize,
    pub other: usize,
    pub not_recorded: usize,
    pub total_sessions: usize,
    pub pct: Option<f64>,
    pub official_pct: Option<f64>,
    pub states: Vec<AttendanceState>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttendanceSessionSummary {
    pub label: String,
    pub date: Option<String>,
    pub position: usize,
    pub present: usize,
    pub absent: usize,
    pub justified: usize,
    pub other: usize,
    pub not_recorded: usize,
    pub held: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttendanceClassSummary {
    pub student_count: usize,
    pub session_count: usize,
    pub held_sessions: usize,
    pub overall_pct: Option<f64>,
    pub at_risk_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttendanceAnalysis {
    pub metadata: ClassMetadata,
    pub sessions: Vec<AttendanceSessionSummary>,
    pub students: Vec<AttendanceStudentSummary>,
    pub class: AttendanceClassSummary,
    pub warnings: Vec<ParseWarning>,
}

impl From<&ParsedAttendance> for AttendanceAnalysis {
    fn from(attendance: &ParsedAttendance) -> Self {
        let total_sessions = attendance.sessions.len();

        let mut students = attendance
            .records
            .iter()
            .map(|record| {
                let mut present = 0;
                let mut absent = 0;
                let mut justified = 0;
                let mut other = 0;
                let mut not_recorded = 0;

                for state in &record.states {
                    match state {
                        AttendanceState::Present => present += 1,
                        AttendanceState::Absent => absent += 1,
                        AttendanceState::Justified => justified += 1,
                        AttendanceState::NotRecorded => not_recorded += 1,
                        AttendanceState::Other(_) => other += 1,
                    }
                }

                let recorded = present + absent + justified + other;
                let pct = if recorded > 0 {
                    Some(present as f64 / recorded as f64 * 100.0)
                } else {
                    None
                };

                AttendanceStudentSummary {
                    carnet: record.carnet.clone(),
                    name: record.name.clone(),
                    program: record.program.clone(),
                    present,
                    absent,
                    justified,
                    other,
                    not_recorded,
                    total_sessions,
                    pct,
                    official_pct: record.official_percent,
                    states: record.states.clone(),
                }
            })
            .collect::<Vec<_>>();

        let sessions = (0..total_sessions)
            .map(|position| {
                let mut present = 0;
                let mut absent = 0;
                let mut justified = 0;
                let mut other = 0;
                let mut not_recorded = 0;

                for record in &attendance.records {
                    match record.states.get(position) {
                        Some(AttendanceState::Present) => present += 1,
                        Some(AttendanceState::Absent) => absent += 1,
                        Some(AttendanceState::Justified) => justified += 1,
                        Some(AttendanceState::Other(_)) => other += 1,
                        _ => not_recorded += 1,
                    }
                }

                let session = &attendance.sessions[position];
                AttendanceSessionSummary {
                    label: session.label.clone(),
                    date: session.date.clone(),
                    position,
                    present,
                    absent,
                    justified,
                    other,
                    not_recorded,
                    held: session.held,
                }
            })
            .collect::<Vec<_>>();

        let total_present: usize = students.iter().map(|student| student.present).sum();
        let total_recorded: usize = students
            .iter()
            .map(|student| student.present + student.absent + student.justified + student.other)
            .sum();

        let class = AttendanceClassSummary {
            student_count: students.len(),
            session_count: total_sessions,
            held_sessions: attendance
                .sessions
                .iter()
                .filter(|session| session.held)
                .count(),
            overall_pct: if total_recorded > 0 {
                Some(total_present as f64 / total_recorded as f64 * 100.0)
            } else {
                None
            },
            at_risk_count: students
                .iter()
                .filter(|student| {
                    student
                        .pct
                        .is_some_and(|pct| pct < ATTENDANCE_RISK_THRESHOLD)
                })
                .count(),
        };

        students.sort_by(|a, b| {
            b.pct
                .unwrap_or(-1.0)
                .partial_cmp(&a.pct.unwrap_or(-1.0))
                .unwrap_or(std::cmp::Ordering::Equal)
        });

        Self {
            metadata: attendance.metadata.clone(),
            sessions,
            students,
            class,
            warnings: attendance.warnings.clone(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CourseStudentSummary {
    pub carnet: String,
    pub name: String,
    pub program: Option<String>,
    pub np1: Option<f64>,
    pub np2: Option<f64>,
    pub final_grade: Option<f64>,
    pub passed: Option<bool>,
    pub points_needed_in_p2: Option<f64>,
    pub mathematically_possible: Option<bool>,
    pub status: AcademicStatus,
    pub official_final: Option<f64>,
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
    pub average_final: Option<f64>,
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
        partial1: Option<&ParsedGradebook>,
        partial2: Option<&ParsedGradebook>,
        attendance1: Option<&ParsedAttendance>,
        attendance2: Option<&ParsedAttendance>,
    ) -> Self {
        let analysis1 = partial1.map(PartialAnalysis::from);
        let analysis2 = partial2.map(PartialAnalysis::from);
        let attendance_analysis1 = attendance1.map(AttendanceAnalysis::from);
        let attendance_analysis2 = attendance2.map(AttendanceAnalysis::from);

        let metadata = partial1
            .map(|partial| partial.metadata.clone())
            .or_else(|| partial2.map(|partial| partial.metadata.clone()))
            .or_else(|| attendance1.map(|attendance| attendance.metadata.clone()))
            .or_else(|| attendance2.map(|attendance| attendance.metadata.clone()))
            .unwrap_or_default();

        let mut students: Vec<CourseStudentSummary> = Vec::new();

        if let Some(analysis) = &analysis1 {
            for student in &analysis.students {
                upsert_course_student(
                    &mut students,
                    &student.carnet,
                    &student.name,
                    student.program.clone(),
                );
            }
        }

        if let Some(analysis) = &analysis2 {
            for student in &analysis.students {
                upsert_course_student(
                    &mut students,
                    &student.carnet,
                    &student.name,
                    student.program.clone(),
                );
            }
        }

        if let Some(analysis) = &attendance_analysis1 {
            for student in &analysis.students {
                upsert_course_student(
                    &mut students,
                    &student.carnet,
                    &student.name,
                    student.program.clone(),
                );
            }
        }

        if let Some(analysis) = &attendance_analysis2 {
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
                student.official_final = first.official_final;
            }
            if let Some(second) = second {
                student.np2 = Some(second.np);
            }

            student.final_grade = match (student.np1, student.np2) {
                (Some(np1), Some(np2)) => Some(final_grade(np1, np2)),
                _ => None,
            };
            student.passed = student.final_grade.map(|grade| grade >= PASSING_SCORE);
            student.points_needed_in_p2 = student.np1.map(points_needed_in_p2);
            student.mathematically_possible = student.np1.map(mathematically_possible);
            student.status = match (student.np1, student.np2) {
                (Some(np1), Some(np2)) => course_status(
                    Some(np1),
                    Some(np2),
                    analysis1
                        .as_ref()
                        .map(|analysis| analysis.class.declared_total)
                        .unwrap_or(0.0),
                    analysis2
                        .as_ref()
                        .map(|analysis| analysis.class.declared_total)
                        .unwrap_or(0.0),
                ),
                (Some(np1), None) => course_status(
                    Some(np1),
                    None,
                    analysis1
                        .as_ref()
                        .map(|analysis| analysis.class.declared_total)
                        .unwrap_or(0.0),
                    0.0,
                ),
                (None, Some(np2)) => course_status(
                    None,
                    Some(np2),
                    0.0,
                    analysis2
                        .as_ref()
                        .map(|analysis| analysis.class.declared_total)
                        .unwrap_or(0.0),
                ),
                (None, None) => AcademicStatus::InProgress,
            };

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
            average_final: mean(&finals),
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
        passed: None,
        points_needed_in_p2: None,
        mathematically_possible: None,
        status: AcademicStatus::InProgress,
        official_final: None,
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

fn count_status(students: &[StudentPartialSummary], status: AcademicStatus) -> usize {
    students
        .iter()
        .filter(|student| student.status == status)
        .count()
}

fn mean(values: &[f64]) -> Option<f64> {
    if values.is_empty() {
        None
    } else {
        Some(values.iter().sum::<f64>() / values.len() as f64)
    }
}

fn sample_std_dev(values: &[f64]) -> Option<f64> {
    if values.len() < 2 {
        return None;
    }
    let average = mean(values)?;
    let variance = values
        .iter()
        .map(|value| (value - average).powi(2))
        .sum::<f64>()
        / (values.len() as f64 - 1.0);
    Some(variance.sqrt())
}

fn compute_percentiles(values: &[f64]) -> Vec<Option<f64>> {
    let count = values.len();
    if count == 0 {
        return Vec::new();
    }

    let mut indexed = values
        .iter()
        .copied()
        .enumerate()
        .collect::<Vec<(usize, f64)>>();
    indexed.sort_by(|a, b| a.1.partial_cmp(&b.1).unwrap_or(std::cmp::Ordering::Equal));

    let mut result = vec![None; count];
    if count == 1 {
        result[0] = Some(100.0);
        return result;
    }

    for (rank, (index, _)) in indexed.iter().enumerate() {
        result[*index] = Some(rank as f64 / (count - 1) as f64 * 100.0);
    }

    result
}
