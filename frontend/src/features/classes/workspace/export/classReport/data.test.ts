import { describe, expect, it } from 'vitest';

import type {
  ClassAnalytics,
  ClassProjection,
  PartialEvaluationAnalytics,
  StudentProjection,
} from '@/features/classes/contracts/analytics';
import type { AttendanceAnalysis } from '@/features/classes/contracts/attendance';
import type {
  CourseAnalysis,
  CourseStudentSummary,
} from '@/features/classes/contracts/course';
import type {
  GradeValue,
  PartialAnalysis,
  StudentPartialSummary,
} from '@/features/classes/contracts/gradebook';
import type { ClassMetadata } from '@/features/classes/contracts/metadata';

import { buildClassReport } from './build';
import {
  buildAttendance,
  buildAttention,
  buildBands,
  buildDelta,
  buildEvaluationChart,
  buildEvaluationRows,
  buildExecutiveReportData,
  buildOutcome,
  buildPartialSummaries,
  buildProjection,
} from './data';

const metadata: ClassMetadata = {
  period: '2026',
  course_code: 'MAT101',
  course_name: 'Cálculo I',
  group_label: 'A',
  year_label: '2026',
  program_label: 'Ingeniería',
  description_lines: [],
};

function courseStudent(
  patch: Partial<CourseStudentSummary> = {},
): CourseStudentSummary {
  return {
    carnet: '0001',
    name: 'Ana',
    program: 'Ingeniería',
    np1: 80,
    np2: 85,
    final_grade: 83,
    final_is_definitive: true,
    final_top: 1,
    final_percentile: 100,
    passed: true,
    points_needed_in_p2: null,
    mathematically_possible: true,
    outcome: 'Approved',
    attendance_right: 'preserved',
    official_final: null,
    computed_final: 83,
    final_source: 'computed',
    final_discrepancy: null,
    attendance_pct: 90,
    ...patch,
  };
}

function course(
  students: CourseStudentSummary[],
  classPatch: Partial<CourseAnalysis['class']> = {},
): CourseAnalysis {
  const finals = students
    .map((student) => student.final_grade)
    .filter((value): value is number => value !== null);
  return {
    metadata,
    partial1: null,
    partial2: null,
    attendance1: null,
    attendance2: null,
    students,
    class: {
      student_count: students.length,
      partial1_students: students.filter((student) => student.np1 !== null)
        .length,
      partial2_students: students.filter((student) => student.np2 !== null)
        .length,
      approved_count: finals.filter((value) => value >= 70).length,
      failed_count: finals.filter((value) => value < 70).length,
      in_progress_count: students.filter(
        (student) => student.final_grade === null,
      ).length,
      attendance_right_lost_count: students.filter(
        (student) => student.attendance_right === 'lost',
      ).length,
      average_final:
        finals.length > 0
          ? finals.reduce((sum, value) => sum + value, 0) / finals.length
          : null,
      finals_are_definitive: true,
      ...classPatch,
    },
  };
}

function grade(value: number | null): GradeValue {
  return value === null
    ? { status: 'not_recorded' }
    : { status: 'numeric', value };
}

function partialStudent(
  carnet: string,
  name: string,
  np: number,
  grades: (number | null)[],
): StudentPartialSummary {
  return {
    carnet,
    name,
    email: null,
    program: 'Ingeniería',
    np,
    np_source: 'computed',
    official_np: null,
    computed_np: np,
    declared_total: 80,
    grades: grades.map(grade),
    lost_points: null,
    level: 'no_data',
    percentile: null,
    top: null,
    in_progress: false,
    official_final: null,
    points_needed_in_p2: 139 - np,
    mathematically_possible: true,
  };
}

function partial(): PartialAnalysis {
  return {
    metadata,
    evaluations: [
      {
        id: 'eval-0',
        name: 'Control 1',
        position: 0,
        kind: 'ordinary',
        max_score: 20,
        max_score_source: 'fraction',
        weight_percent: 20,
        average: 15,
        std_dev: 4.08,
        highest_score: 20,
        lowest_score: 10,
        evaluated_count: 3,
        missing_count: 0,
        applied: true,
        all_zero: false,
      },
      {
        id: 'eval-1',
        name: 'Examen',
        position: 1,
        kind: 'exam',
        max_score: 40,
        max_score_source: 'fraction',
        weight_percent: 40,
        average: 29.33,
        std_dev: 8.08,
        highest_score: 40,
        lowest_score: 20,
        evaluated_count: 3,
        missing_count: 0,
        applied: true,
        all_zero: false,
      },
      {
        id: 'eval-2',
        name: 'Tarea no realizada',
        position: 2,
        kind: 'ordinary',
        max_score: 20,
        max_score_source: 'fraction',
        weight_percent: 20,
        average: 0,
        std_dev: 0,
        highest_score: 0,
        lowest_score: 0,
        evaluated_count: 3,
        missing_count: 0,
        applied: false,
        all_zero: true,
      },
    ],
    students: [
      partialStudent('0001', 'Ana', 43, [15, 28, 0]),
      partialStudent('0002', 'Beto', 30, [10, 20, 0]),
      partialStudent('0003', 'Carla', 60, [20, 40, 0]),
    ],
    class: {
      student_count: 3,
      evaluation_count: 3,
      declared_total: 80,
      evaluated_total: 60,
      overall_average: 44.33,
      overall_std_dev: 12.47,
      in_progress_count: 0,
    },
    warnings: [],
  };
}

function analyticsEvaluation(
  id: string,
  name: string,
  position: number,
  kind: 'ordinary' | 'exam',
  role: 'instrument' | 'component',
  weight: number,
  maxScore: number,
) {
  return {
    id,
    name,
    position,
    kind,
    role,
    weight,
    weight_basis: 'max_score' as const,
    max_score: maxScore,
    max_score_source: 'fraction' as const,
    evaluated_count: 3,
    coverage: 1,
    all_zero: false,
    mean_pct: 75,
    deficit_pct: 25,
    concentration: null,
    alignment: null,
  };
}

function partialAnalytics(): PartialEvaluationAnalytics {
  return {
    roster_size: 3,
    status: 'open',
    planned_total: 100,
    evaluated_weight: 60,
    observed_weight: 60,
    pending_weight: 40,
    data_status: 'partial',
    weight_basis: 'max_score',
    evaluations: [
      analyticsEvaluation('eval-0', 'Control 1', 0, 'ordinary', 'instrument', 20, 20),
      analyticsEvaluation('eval-1', 'Examen', 1, 'exam', 'instrument', 40, 40),
      analyticsEvaluation(
        'eval-2',
        'Tarea no realizada',
        2,
        'ordinary',
        'instrument',
        20,
        20,
      ),
    ],
    consistency: [],
    exam: null,
  };
}

function analytics(): ClassAnalytics {
  return {
    partial1: partialAnalytics(),
    partial2: null,
    projection: null,
  };
}

function studentProjection(
  carnet: string,
  status: StudentProjection['status'],
  patch: Partial<StudentProjection> = {},
): StudentProjection {
  return {
    carnet,
    name: carnet,
    phase: 'partial1',
    np1: 40,
    np2_current: null,
    np2_evaluated: null,
    np2_lost: null,
    np2_max_achievable: 100,
    final_grade: null,
    passed: null,
    need_remaining: 20,
    remaining_min: 100,
    remaining_max: 100,
    required_rate_low: 0.2,
    required_rate_high: 0.2,
    required_percentile: 50,
    percentile_n: 10,
    percentile_provisional: false,
    scenarios: [],
    status,
    notes: [],
    ...patch,
  };
}

function projection(): ClassProjection {
  return {
    phase: 'partial1',
    partial1_status: 'open',
    partial2_status: 'open',
    planned_total: 200,
    observed_weight: 60,
    pending_weight: 140,
    data_status: 'partial',
    students: [
      studentProjection('0001', 'assured'),
      studentProjection('0002', 'impossible'),
      studentProjection('0003', 'risky'),
      studentProjection('0004', 'unknown'),
    ],
  };
}

function attendance(): AttendanceAnalysis {
  return {
    metadata,
    sessions: [
      {
        label: 'S1',
        date: '2026-02-10',
        position: 0,
        present: 2,
        absent: 1,
        justified: 0,
        other: 0,
        not_recorded: 0,
        held: true,
      },
      {
        label: 'S2',
        date: '2026-02-17',
        position: 1,
        present: 3,
        absent: 0,
        justified: 0,
        other: 0,
        not_recorded: 0,
        held: true,
      },
    ],
    students: [
      {
        carnet: '0001',
        name: 'Ana',
        program: 'Ingeniería',
        present: 2,
        absent: 0,
        justified: 0,
        other: 0,
        not_recorded: 0,
        total_sessions: 2,
        pct: 100,
        official_pct: 100,
        right: 'preserved',
        states: ['present', 'present'],
      },
      {
        carnet: '0002',
        name: 'Beto',
        program: 'Ingeniería',
        present: 1,
        absent: 1,
        justified: 0,
        other: 0,
        not_recorded: 0,
        total_sessions: 2,
        pct: 50,
        official_pct: 50,
        right: 'lost',
        states: ['present', 'absent'],
      },
      {
        carnet: '0003',
        name: 'Carla',
        program: 'Ingeniería',
        present: 2,
        absent: 0,
        justified: 0,
        other: 0,
        not_recorded: 0,
        total_sessions: 2,
        pct: 100,
        official_pct: 100,
        right: 'preserved',
        states: ['present', 'present'],
      },
    ],
    class: {
      student_count: 3,
      session_count: 2,
      held_sessions: 2,
      overall_pct: 83.3,
      lost_right_count: 1,
    },
    warnings: [],
  };
}

describe('class report data', () => {
  it('builds grade bands from final grades', () => {
    const result = buildBands(
      course([
        courseStudent({ carnet: '1', final_grade: 75 }),
        courseStudent({ carnet: '2', final_grade: 65 }),
        courseStudent({ carnet: '3', final_grade: null }),
        courseStudent({ carnet: '4', final_grade: 72 }),
      ]),
    );

    expect(result.total).toBe(3);
    expect(result.bands.find((band) => band.label === '60-70')?.count).toBe(1);
    expect(result.bands.find((band) => band.label === '70-80')?.count).toBe(2);
    expect(result.bands.find((band) => band.label === '70-80')?.pct).toBeCloseTo(
      66.67,
      2,
    );
  });

  it('builds the course outcome segments', () => {
    const result = buildOutcome(
      course([
        courseStudent({ carnet: '1', final_grade: 83 }),
        courseStudent({ carnet: '2', final_grade: 65 }),
        courseStudent({ carnet: '3', final_grade: null }),
        courseStudent({ carnet: '4', final_grade: 72 }),
      ]),
    );

    expect(result.total).toBe(4);
    expect(result.segments.map((segment) => segment.value)).toEqual([2, 1, 1]);
    expect(result.segments[0].displayValue).toContain('50%');
  });

  it('builds projection segments and attention count', () => {
    const result = buildProjection(projection());

    expect(result.total).toBe(4);
    expect(result.attentionCount).toBe(2);
    expect(result.remaining).toBe('100');
    expect(
      result.segments.find((segment) => segment.label === 'Riesgoso')?.value,
    ).toBe(1);
    expect(
      result.segments.find((segment) => segment.label === 'Sin datos')?.value,
    ).toBe(1);
  });

  it('summarizes both partials', () => {
    const courseData = course([courseStudent()]);
    courseData.partial1 = partial();

    const [first, second] = buildPartialSummaries(courseData, analytics());

    expect(first.hasData).toBe(true);
    expect(first.status).toBe('open');
    expect(first.evaluatedTotal).toBe(60);
    expect(first.pendingTotal).toBe(40);
    expect(first.appliedCount).toBe(2);
    expect(first.evaluationCount).toBe(3);
    expect(second.hasData).toBe(false);
    expect(second.status).toBe('missing');
  });

  it('builds evaluation rows with normalized means and states', () => {
    const courseData = course([courseStudent()]);
    courseData.partial1 = partial();

    const rows = buildEvaluationRows(courseData, analytics());
    const control = rows.find((row) => row.id === 'eval-0');
    const exam = rows.find((row) => row.id === 'eval-1');
    const task = rows.find((row) => row.id === 'eval-2');

    expect(control?.meanPct).toBeCloseTo(75, 2);
    expect(control?.status).toBe('Aplicada');
    expect(exam?.meanPct).toBeCloseTo(73.33, 2);
    expect(task?.status).toBe('No realizada');
    expect(task?.allZero).toBe(true);
    expect(task?.meanPct).toBe(0);
  });

  it('marks component evaluations and excludes them from the chart', () => {
    const courseData = course([courseStudent()]);
    courseData.partial1 = partial();
    const analyticsData = analytics();
    analyticsData.partial1!.evaluations[2] = analyticsEvaluation(
      'eval-2',
      'Tarea no realizada',
      2,
      'ordinary',
      'component',
      20,
      20,
    );

    const rows = buildEvaluationRows(courseData, analyticsData);
    const task = rows.find((row) => row.id === 'eval-2');
    const chart = buildEvaluationChart(rows);

    expect(task?.status).toBe('Componente');
    expect(chart.map((row) => row.id)).toEqual(['eval-1', 'eval-0']);
  });

  it('builds the delta between partials', () => {
    const result = buildDelta(
      course([
        courseStudent({ carnet: '1', np1: 80, np2: 85 }),
        courseStudent({ carnet: '2', np1: 70, np2: 70 }),
        courseStudent({ carnet: '3', np1: 60, np2: 50 }),
        courseStudent({ carnet: '4', np1: null, np2: 80 }),
      ]),
    );

    expect(result.total).toBe(3);
    expect(result.improved).toBe(1);
    expect(result.same).toBe(1);
    expect(result.dropped).toBe(1);
    expect(result.averageDelta).toBeCloseTo(-1.67, 2);
  });

  it('builds attendance summaries and session percentages', () => {
    const result = buildAttendance(attendance(), 1);

    expect(result).not.toBeNull();
    expect(result?.summary.preserved).toBe(2);
    expect(result?.summary.lost).toBe(1);
    expect(result?.summary.overallPct).toBe(83.3);
    expect(result?.sessions[0].pct).toBeCloseTo(66.67, 2);
    expect(result?.sessions[1].pct).toBe(100);
  });

  it('builds the attention list and sorts it by severity', () => {
    const courseData = course([
      courseStudent({ carnet: '0001', name: 'Ana', final_grade: 83 }),
      courseStudent({
        carnet: '0002',
        name: 'Beto',
        final_grade: 65,
        attendance_right: 'lost',
        attendance_pct: 50,
      }),
      courseStudent({
        carnet: '0003',
        name: 'Carla',
        final_grade: 83,
        attendance_right: 'preserved',
      }),
    ]);
    courseData.attendance1 = attendance();

    const result = buildAttention(courseData, projection());

    expect(result.total).toBe(2);
    expect(result.rows[0].name).toBe('Beto');
    expect(result.rows[0].reasons).toEqual([
      'Reprobado',
      'Sin derecho',
      'Proyección imposible',
    ]);
    expect(result.rows[0].tone).toBe('rose');
    expect(result.rows[1].name).toBe('Carla');
    expect(result.rows[1].reasons).toEqual(['Proyección riesgosa']);
    expect(result.rows[1].tone).toBe('orange');
  });

  it('assembles the executive report data', () => {
    const courseData = course([
      courseStudent({ carnet: '0001', final_grade: 83 }),
      courseStudent({ carnet: '0002', final_grade: 65 }),
    ]);
    courseData.partial1 = partial();
    courseData.attendance1 = attendance();

    const data = buildExecutiveReportData(
      courseData,
      projection(),
      analytics(),
    );

    expect(data.title).toBe('Cálculo I');
    expect(data.kpis).toHaveLength(8);
    expect(data.narrative.length).toBeGreaterThan(0);
    expect(data.partials).toHaveLength(2);
    expect(data.attendance).toHaveLength(2);
    expect(data.evaluationRows).toHaveLength(3);
    expect(data.evaluationChart.length).toBe(2);
    expect(data.caveats.provisional).toBe(false);
    expect(data.caveats.missingPartial).toBe(2);
  });

  it('builds the PDF without runtime errors', () => {
    const courseData = course([
      courseStudent({ carnet: '0001', final_grade: 83 }),
      courseStudent({ carnet: '0002', final_grade: 65 }),
    ]);
    courseData.partial1 = partial();
    courseData.attendance1 = attendance();

    const doc = buildClassReport(
      courseData,
      projection(),
      analytics(),
      null,
    );

    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(3);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(1000);
  });

  it('builds the PDF with missing data', () => {
    const courseData = course([
      courseStudent({
        carnet: '0001',
        np1: null,
        np2: null,
        final_grade: null,
        final_is_definitive: false,
        final_top: null,
        final_percentile: null,
        passed: null,
        points_needed_in_p2: null,
        outcome: 'InProgress',
        attendance_right: 'no_data',
        official_final: null,
        computed_final: null,
        final_source: 'missing',
        final_discrepancy: null,
        attendance_pct: null,
      }),
    ]);
    courseData.class = {
      ...courseData.class,
      finals_are_definitive: false,
      average_final: null,
      approved_count: 0,
      failed_count: 0,
      in_progress_count: 1,
      attendance_right_lost_count: 0,
    };

    const doc = buildClassReport(courseData, null, null, null);

    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(3);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(1000);
  });
});
