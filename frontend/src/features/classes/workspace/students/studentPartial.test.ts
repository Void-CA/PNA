import { describe, expect, it } from 'vitest';

import type {
  AttendanceAnalysis,
  AttendanceStudentSummary,
} from '@/features/classes/contracts/attendance';
import type { ClassDetail, PartialInfo } from '@/features/classes/contracts/class';
import type {
  CourseAnalysis,
  CourseStudentSummary,
} from '@/features/classes/contracts/course';
import type {
  EvaluationSummary,
  PartialAnalysis,
  StudentPartialSummary,
} from '@/features/classes/contracts/gradebook';
import {
  buildPartialComparison,
  buildPartialView,
  collectPartialStats,
} from './studentPartial';

const metadata = {
  period: 'IIIC-2026',
  course_code: '0410',
  course_name: 'Tecnologías de la Información',
  group_label: 'Gpo 1',
  year_label: '2026',
  program_label: 'Ingeniería en Sistemas',
  description_lines: [],
};

const CARNET = '00-0000-1000';

function courseStudent(
  patch: Partial<CourseStudentSummary> = {},
): CourseStudentSummary {
  return {
    carnet: CARNET,
    name: 'Ana López',
    program: null,
    np1: null,
    np2: null,
    final_grade: null,
    final_is_definitive: false,
    passed: null,
    points_needed_in_p2: null,
    mathematically_possible: null,
    status: 'InProgress',
    risk: 'no_data',
    attendance_right: 'no_data',
    official_final: null,
    computed_final: null,
    final_source: 'missing',
    final_discrepancy: null,
    attendance_pct: null,
    ...patch,
  };
}

function partialStudent(
  patch: Partial<StudentPartialSummary> = {},
): StudentPartialSummary {
  return {
    carnet: CARNET,
    name: 'Ana López',
    email: null,
    program: null,
    np: 0,
    np_source: 'computed',
    official_np: null,
    computed_np: 0,
    declared_total: 100,
    grades: [],
    lost_points: null,
    progress_pct: null,
    percentile: null,
    status: 'InProgress',
    risk: 'no_data',
    official_final: null,
    points_needed_in_p2: 0,
    mathematically_possible: true,
    ...patch,
  };
}

function evaluation(
  patch: Partial<EvaluationSummary> = {},
): EvaluationSummary {
  return {
    id: 'e1',
    name: 'Examen 1',
    position: 0,
    max_score: 100,
    max_score_source: 'weight',
    weight_percent: 100,
    average: 70,
    std_dev: null,
    highest_score: null,
    lowest_score: null,
    evaluated_count: 1,
    missing_count: 0,
    applied: true,
    all_zero: false,
    ...patch,
  } as unknown as EvaluationSummary;
}

function partial(
  students: StudentPartialSummary[],
  evaluations: EvaluationSummary[] = [],
): PartialAnalysis {
  return {
    metadata,
    evaluations,
    students,
    class: {
      student_count: students.length,
      evaluation_count: evaluations.length,
      declared_total: 100,
      overall_average: 70,
      overall_std_dev: null,
      approved_count: 0,
      failed_count: 0,
      on_track_count: 0,
      warning_count: 0,
      critical_count: 0,
      in_progress_count: 0,
    },
    warnings: [],
  };
}

function attendanceStudent(
  patch: Partial<AttendanceStudentSummary> = {},
): AttendanceStudentSummary {
  return {
    carnet: CARNET,
    name: 'Ana López',
    program: null,
    present: 9,
    absent: 1,
    justified: 0,
    other: 0,
    not_recorded: 0,
    total_sessions: 10,
    pct: 90,
    official_pct: null,
    right: 'preserved',
    states: [],
    ...patch,
  };
}

function attendance(students: AttendanceStudentSummary[]): AttendanceAnalysis {
  return {
    metadata,
    sessions: [],
    students,
    class: {
      student_count: students.length,
      session_count: 10,
      held_sessions: 10,
      overall_pct: 80,
      lost_right_count: 0,
    },
    warnings: [],
  };
}

function course(patch: Partial<CourseAnalysis> = {}): CourseAnalysis {
  return {
    metadata,
    partial1: null,
    partial2: null,
    attendance1: null,
    attendance2: null,
    students: [courseStudent()],
    class: {
      student_count: 1,
      partial1_students: 0,
      partial2_students: 0,
      approved_count: 0,
      failed_count: 0,
      in_progress_count: 1,
      attention_count: 0,
      at_risk_count: 0,
      high_risk_count: 0,
      risk_count: 0,
      no_data_count: 1,
      attendance_right_lost_count: 0,
      average_final: null,
      finals_are_definitive: false,
    },
    ...patch,
  };
}

function partialInfo(
  ordinal: number,
  patch: Partial<PartialInfo> = {},
): PartialInfo {
  return {
    id: ordinal,
    ordinal,
    label: ordinal === 1 ? 'Primer parcial' : 'Segundo parcial',
    status: 'open',
    status_reason: null,
    planned_total: 100,
    expected_total: 100,
    observed_total: 0,
    pending_total: 100,
    has_grades: false,
    has_applied_grades: false,
    has_attendance: false,
    import_count: 0,
    last_import_at: null,
    ...patch,
  };
}

function classDetail(
  current: CourseAnalysis,
  partials: PartialInfo[] = [],
): ClassDetail {
  return {
    class_group_id: 1,
    metadata,
    partials,
    imports: [],
    course: current,
    analytics: { partial1: null, partial2: null, projection: null },
    inconsistencies: [],
    pinned: false,
    archived: false,
    last_opened_at: null,
  };
}

describe('collectPartialStats', () => {
  it('counts student deliveries and ignores evaluations the course has not applied', () => {
    const student = partialStudent({
      grades: [
        { status: 'numeric', value: 80 },
        { status: 'not_recorded' },
        { status: 'not_recorded' },
      ],
    });
    const stats = collectPartialStats(
      partial(
        [student],
        [
          evaluation({ id: 'e1' }),
          evaluation({ id: 'e2' }),
          evaluation({ id: 'e3', applied: false, all_zero: true }),
        ],
      ),
      student,
    );

    expect(stats.applied).toBe(2);
    expect(stats.recorded).toBe(1);
    expect(stats.pending).toBe(1);
    expect(stats.recorded + stats.pending).toBe(stats.applied);
    expect(stats.best?.pct).toBe(80);
    expect(stats.worst?.pct).toBe(80);
  });

  it('counts labels and withdrawals as records, not pending deliveries', () => {
    const student = partialStudent({
      grades: [
        { status: 'numeric', value: 80 },
        { status: 'label', value: 'Aprobado' },
        { status: 'withdrawn' },
        { status: 'not_recorded' },
      ],
    });
    const stats = collectPartialStats(
      partial(
        [student],
        [
          evaluation({ id: 'e1' }),
          evaluation({ id: 'e2' }),
          evaluation({ id: 'e3' }),
          evaluation({ id: 'e4' }),
        ],
      ),
      student,
    );

    expect(stats.applied).toBe(4);
    expect(stats.recorded).toBe(3);
    expect(stats.pending).toBe(1);
  });

  it('does not count an all-zero evaluation as pending when the course has not applied it', () => {
    const student = partialStudent();
    const stats = collectPartialStats(
      partial(
        [student],
        [evaluation({ id: 'e1', applied: false, all_zero: true })],
      ),
      student,
    );

    expect(stats.applied).toBe(0);
    expect(stats.recorded).toBe(0);
    expect(stats.pending).toBe(0);
  });
});

describe('buildPartialView', () => {
  it('combines grades, attendance, risk and exam right for a partial', () => {
    const student = courseStudent({ np1: 72 });
    const current = course({
      partial1: partial([
        partialStudent({
          np: 72,
          progress_pct: 72,
          status: 'OnTrack',
          risk: 'on_track',
        }),
      ]),
      attendance1: attendance([attendanceStudent({ pct: 90 })]),
      students: [student],
    });

    const view = buildPartialView(current, null, CARNET, 1);

    expect(view.hasGrades).toBe(true);
    expect(view.hasAttendance).toBe(true);
    expect(view.studentInGrades).toBe(true);
    expect(view.studentInAttendance).toBe(true);
    expect(view.risk).toBe('on_track');
    expect(view.right).toBe('preserved');
    expect(view.status).toBe('unknown');
    expect(view.stats.applied).toBe(0);
  });

  it('uses the final grade to classify risk in the second partial', () => {
    const student = courseStudent({
      np1: 80,
      np2: 60,
      final_grade: 70,
      final_is_definitive: true,
      risk: 'on_track',
    });
    const current = course({
      partial1: partial([partialStudent({ np: 80 })]),
      partial2: partial([partialStudent({ np: 60 })]),
      students: [student],
    });

    const view = buildPartialView(current, null, CARNET, 2);

    expect(view.risk).toBe('on_track');
    expect(view.riskBasis).toBe('final');
  });

  it('exposes the stored partial status when the class detail is available', () => {
    const current = course({
      partial1: partial([partialStudent({ np: 72, status: 'OnTrack' })]),
    });
    const detail = classDetail(current, [
      partialInfo(1, {
        status: 'closed',
        status_reason: 'exam',
        expected_total: 100,
      }),
    ]);

    const view = buildPartialView(current, detail, CARNET, 1);

    expect(view.status).toBe('closed');
    expect(view.info?.status_reason).toBe('exam');
  });

  it('keeps the partial data but marks grades as unavailable when the student is missing', () => {
    const current = course({
      partial1: partial([partialStudent({ carnet: 'other-student' })]),
    });

    const view = buildPartialView(current, null, CARNET, 1);

    expect(view.partial).not.toBeNull();
    expect(view.student).toBeNull();
    expect(view.hasGrades).toBe(false);
    expect(view.studentInGrades).toBe(false);
  });

  it('distinguishes an applied evaluation from a real student score', () => {
    const current = course({
      partial1: partial([partialStudent({ np: 0, grades: [] })], [evaluation()]),
    });

    const view = buildPartialView(current, null, CARNET, 1);
    const comparison = buildPartialComparison({
      1: view,
      2: buildPartialView(current, null, CARNET, 2),
    });
    const npRow = comparison.rows.find((row) => row.id === 'np');

    expect(view.hasAppliedEvaluations).toBe(true);
    expect(view.hasStudentScores).toBe(false);
    expect(npRow?.first.text).toBe('—');
    expect(npRow?.first.hint).toBe('Sin notas registradas');
  });
});

describe('buildPartialComparison', () => {
  it('compares both partials and computes the changes', () => {
    const student = courseStudent({
      np1: 72,
      np2: 64,
      final_grade: 68,
      final_is_definitive: false,
    });
    const current = course({
      partial1: partial(
        [
          partialStudent({
            np: 72,
            progress_pct: 72,
            status: 'OnTrack',
            percentile: 70,
            grades: [{ status: 'numeric', value: 72 }],
          }),
        ],
        [evaluation({ id: 'p1-e1' })],
      ),
      partial2: partial(
        [
          partialStudent({
            np: 64,
            progress_pct: 64,
            status: 'Warning',
            percentile: 40,
            grades: [{ status: 'numeric', value: 64 }],
          }),
        ],
        [evaluation({ id: 'p2-e1' })],
      ),
      attendance1: attendance([attendanceStudent({ pct: 90 })]),
      attendance2: attendance([
        attendanceStudent({
          present: 7,
          absent: 2,
          justified: 1,
          pct: 75,
          right: 'lost',
        }),
      ]),
      students: [student],
    });

    const view1 = buildPartialView(current, null, CARNET, 1);
    const view2 = buildPartialView(current, null, CARNET, 2);
    const comparison = buildPartialComparison({ 1: view1, 2: view2 });

    const npRow = comparison.rows.find((row) => row.id === 'np');
    expect(npRow?.first.text).toBe('72 / 100');
    expect(npRow?.second.text).toBe('64 / 100');
    expect(npRow?.change?.text).toBe('-8');

    expect(comparison.rows.map((row) => row.id)).toEqual([
      'np',
      'recorded',
      'pending',
      'risk',
      'attendance',
      'right',
    ]);

    const recordedRow = comparison.rows.find((row) => row.id === 'recorded');
    expect(recordedRow?.first.text).toBe('1 de 1');
    expect(recordedRow?.second.text).toBe('1 de 1');

    const pendingRow = comparison.rows.find((row) => row.id === 'pending');
    expect(pendingRow?.first.text).toBe('0');
    expect(pendingRow?.second.text).toBe('0');

    const attendanceRow = comparison.rows.find(
      (row) => row.id === 'attendance',
    );
    expect(attendanceRow?.change?.text).toBe('-15.0 pp');

    const rightRow = comparison.rows.find((row) => row.id === 'right');
    expect(rightRow?.first.text).toBe('Conserva');
    expect(rightRow?.second.text).toBe('Sin derecho');
    expect(comparison.hasAnyData).toBe(true);
  });

  it('uses dashes and a null change when a partial is missing', () => {
    const current = course({
      partial1: partial([partialStudent({ np: 72, status: 'OnTrack' })]),
      students: [courseStudent({ np1: 72 })],
    });

    const view1 = buildPartialView(current, null, CARNET, 1);
    const view2 = buildPartialView(current, null, CARNET, 2);
    const comparison = buildPartialComparison({ 1: view1, 2: view2 });

    const npRow = comparison.rows.find((row) => row.id === 'np');
    expect(npRow?.second.text).toBe('—');
    expect(npRow?.second.hint).toBe('Sin importar');
    expect(npRow?.change).toBeNull();

    const recordedRow = comparison.rows.find((row) => row.id === 'recorded');
    expect(recordedRow?.second.text).toBe('—');
    expect(recordedRow?.second.hint).toBe('Sin importar');

    const attendanceRow = comparison.rows.find(
      (row) => row.id === 'attendance',
    );
    expect(attendanceRow?.first.text).toBe('—');
    expect(attendanceRow?.first.hint).toBe('Sin planilla');

    const rightRow = comparison.rows.find((row) => row.id === 'right');
    expect(rightRow?.first.hint).toBe('Sin planilla');
  });
});
