import { describe, expect, it } from 'vitest';

import type {
  AttendanceAnalysis,
  AttendanceStudentSummary,
} from '@/features/classes/contracts/attendance';
import type { StudentProjection } from '@/features/classes/contracts/analytics';
import type { CourseStudentSummary } from '@/features/classes/contracts/course';
import type {
  PartialAnalysis,
  StudentPartialSummary,
} from '@/features/classes/contracts/gradebook';
import { buildStudentInsightFeed } from './studentInsightFeed';
import type { StudentPartialView } from './studentPartial';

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

function somePartial(): PartialAnalysis {
  return {
    metadata,
    evaluations: [],
    students: [],
    class: {
      student_count: 1,
      evaluation_count: 0,
      declared_total: 100,
      overall_average: null,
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

function someAttendance(): AttendanceAnalysis {
  return {
    metadata,
    sessions: [],
    students: [attendanceStudent()],
    class: {
      student_count: 1,
      session_count: 10,
      held_sessions: 10,
      overall_pct: 90,
      lost_right_count: 0,
    },
    warnings: [],
  };
}

function view(
  ordinal: 1 | 2,
  patch: Partial<StudentPartialView> = {},
): StudentPartialView {
  return {
    ordinal,
    label: ordinal === 1 ? 'Primer parcial' : 'Segundo parcial',
    partial: null,
    student: null,
    info: null,
    attendance: null,
    attendanceStudent: null,
    analytics: null,
    consistency: null,
    stats: { applied: 0, total: 0, recorded: 0, pending: 0, best: null, worst: null },
    risk: 'no_data',
    riskBasis: null,
    right: 'no_data',
    status: 'unknown',
    expectedTotal: 100,
    hasGrades: false,
    hasAttendance: false,
    studentInGrades: false,
    studentInAttendance: false,
    hasAppliedEvaluations: false,
    hasStudentScores: false,
    ...patch,
  };
}

function projection(
  patch: Partial<StudentProjection> = {},
): StudentProjection {
  return {
    carnet: CARNET,
    name: 'Ana López',
    np1: 88,
    np2_current: 29,
    np2_evaluated: 55,
    np2_lost: 26,
    np2_max_achievable: 74,
    final_grade: 59,
    passed: false,
    need_total: 51,
    need_remaining: 22,
    remaining_min: 0,
    remaining_max: 45,
    required_rate_low: 22 / 45,
    required_rate_high: null,
    required_percentile: null,
    percentile_n: 0,
    percentile_provisional: false,
    scenarios: [],
    status: 'feasible',
    notes: [],
    ...patch,
  };
}

function build(
  overrides: Partial<Parameters<typeof buildStudentInsightFeed>[0]> = {},
) {
  return buildStudentInsightFeed({
    student: courseStudent(),
    partial1: view(1),
    partial2: view(2),
    projection: null,
    evaluationStats: { best: null, worst: null, missing: 0 },
    rank: null,
    finalsCount: 0,
    percentile: null,
    ...overrides,
  });
}

describe('buildStudentInsightFeed', () => {
  it('points out a missing second partial and does not invent a projection', () => {
    const feed = build({
      student: courseStudent({ np1: 80 }),
      partial1: view(1, {
        partial: somePartial(),
        student: partialStudent({ np: 80 }),
        hasGrades: true,
        hasAppliedEvaluations: true,
      }),
    });

    expect(feed.map((item) => item.id)).toContain('missing-partial-2');
    expect(feed.map((item) => item.id)).not.toContain('situation');
    expect(feed.map((item) => item.id)).not.toContain('delta');
  });

  it('describes a drop between partials', () => {
    const feed = build({
      student: courseStudent({
        np1: 80,
        np2: 60,
        final_grade: 70,
        final_is_definitive: false,
      }),
      partial1: view(1, {
        partial: somePartial(),
        student: partialStudent({ np: 80 }),
        hasGrades: true,
        hasAppliedEvaluations: true,
        hasStudentScores: true,
      }),
      partial2: view(2, {
        partial: somePartial(),
        student: partialStudent({ np: 60 }),
        hasGrades: true,
        hasAppliedEvaluations: true,
        hasStudentScores: true,
      }),
    });

    const item = feed.find((insight) => insight.id === 'delta');
    expect(item?.title).toBe('Bajó 20 pts entre parciales');
    expect(item?.tone).toBe('negative');
  });

  it('flags a lost exam right with its partial and percentage', () => {
    const feed = build({
      partial1: view(1, {
        partial: somePartial(),
        student: partialStudent({ np: 80 }),
        attendance: someAttendance(),
        attendanceStudent: attendanceStudent({ pct: 90 }),
        hasGrades: true,
        hasAttendance: true,
        hasAppliedEvaluations: true,
        right: 'preserved',
      }),
      partial2: view(2, {
        partial: somePartial(),
        student: partialStudent({ np: 60 }),
        attendance: someAttendance(),
        attendanceStudent: attendanceStudent({ pct: 75 }),
        hasGrades: true,
        hasAttendance: true,
        hasAppliedEvaluations: true,
        right: 'lost',
      }),
    });

    const item = feed.find((insight) => insight.id === 'attendance-lost');
    expect(item?.title).toBe('Sin derecho a examen en el segundo parcial');
    expect(item?.tone).toBe('negative');
    expect(item?.detail).toContain('75.0%');
  });

  it('summarizes pending deliveries by partial', () => {
    const feed = build({
      partial1: view(1, {
        partial: somePartial(),
        student: partialStudent({ np: 80 }),
        hasGrades: true,
        hasAppliedEvaluations: true,
        stats: { applied: 2, total: 2, recorded: 1, pending: 1, best: null, worst: null },
      }),
      partial2: view(2, {
        partial: somePartial(),
        student: partialStudent({ np: 60 }),
        hasGrades: true,
        hasAppliedEvaluations: true,
        stats: { applied: 3, total: 3, recorded: 1, pending: 2, best: null, worst: null },
      }),
    });

    const item = feed.find((insight) => insight.id === 'pending');
    expect(item?.title).toBe('Tiene 3 entregas pendientes');
    expect(item?.detail).toContain('1.er parcial: 1');
    expect(item?.detail).toContain('2.º parcial: 2');
  });

  it('turns a feasible projection into a positive insight', () => {
    const feed = build({
      student: courseStudent({
        np1: 88,
        np2: 29,
        final_grade: 59,
        final_is_definitive: false,
      }),
      projection: projection(),
    });

    const item = feed.find((insight) => insight.id === 'situation');
    expect(item?.title).toBe('Necesita 22 de 45 pts');
    expect(item?.tone).toBe('positive');
  });

  it('turns a conditional projection into a warning insight', () => {
    const feed = build({
      student: courseStudent({
        np1: 70,
        np2: 30,
        final_grade: 50,
        final_is_definitive: false,
      }),
      projection: projection({
        status: 'conditional',
        np1: 70,
        np2_current: 30,
        need_total: 69,
        need_remaining: 30,
        required_rate_low: 30 / 45,
      }),
    });

    const item = feed.find((insight) => insight.id === 'situation');
    expect(item?.title).toBe('Necesita 30 de 45 pts');
    expect(item?.tone).toBe('warning');
  });

  it('turns a risky projection into a warning insight', () => {
    const feed = build({
      student: courseStudent({
        np1: 40,
        np2: 50,
        final_grade: 45,
        final_is_definitive: false,
      }),
      projection: projection({
        status: 'risky',
        np1: 40,
        np2_current: 50,
        need_total: 99,
        need_remaining: 49,
        remaining_max: 60,
        required_rate_low: 49 / 60,
      }),
    });

    const item = feed.find((insight) => insight.id === 'situation');
    expect(item?.title).toBe('Necesita 49 de 60 pts');
    expect(item?.tone).toBe('warning');
  });

  it('turns an assured projection into a positive insight', () => {
    const feed = build({
      student: courseStudent({
        np1: 80,
        np2: 60,
        final_grade: 70,
        final_is_definitive: false,
      }),
      projection: projection({
        status: 'assured',
        np1: 80,
        np2_current: 60,
        need_total: 59,
        need_remaining: 0,
        required_rate_low: 0,
      }),
    });

    const item = feed.find((insight) => insight.id === 'situation');
    expect(item?.title).toBe('Mínimo alcanzado');
    expect(item?.tone).toBe('positive');
  });

  it('adds the class rank only when the final is definitive', () => {
    const definitive = build({
      student: courseStudent({
        np1: 80,
        np2: 70,
        final_grade: 75,
        final_is_definitive: true,
      }),
      rank: 5,
      finalsCount: 20,
      percentile: 75,
    });
    expect(definitive.find((insight) => insight.id === 'rank')?.title).toBe(
      'Puesto 5 de 20',
    );

    const provisional = build({
      student: courseStudent({
        np1: 80,
        np2: 70,
        final_grade: 75,
        final_is_definitive: false,
      }),
      rank: 5,
      finalsCount: 20,
      percentile: 75,
    });
    expect(provisional.find((insight) => insight.id === 'rank')).toBeUndefined();
  });

  it('reports when the student is missing from a partial roster', () => {
    const feed = build({
      partial1: view(1, {
        partial: somePartial(),
        student: partialStudent({ np: 80 }),
        hasGrades: true,
        hasAppliedEvaluations: true,
      }),
      partial2: view(2, {
        partial: somePartial(),
        hasGrades: false,
      }),
    });

    const item = feed.find((insight) => insight.id === 'missing-student-2');
    expect(item?.title).toBe('Sin registro en el segundo parcial');
    expect(item?.tone).toBe('warning');
  });
});
