import { describe, expect, it } from 'vitest';

import type {
  CourseAnalysis,
  CourseStudentSummary,
} from '@/features/classes/contracts/course';
import type { PartialAnalysis } from '@/features/classes/contracts/gradebook';
import type { ClassProjection } from '@/features/classes/contracts/analytics';
import {
  ariaSortFor,
  buildStudentRows,
  countStudentProjections,
  normalizeStudentSort,
  resolveNpColumns,
  resolveOutcomeColumns,
  selectStudentRows,
  topColumnLabel,
  type StudentSort,
} from './studentRows';

const metadata = {
  period: 'IIIC-2026',
  course_code: '0410',
  course_name: 'Tecnologías de la Información',
  group_label: 'Gpo 1',
  year_label: '2026',
  program_label: 'Ingeniería en Sistemas',
  description_lines: [],
};

function courseStudent(
  patch: Partial<CourseStudentSummary> = {},
): CourseStudentSummary {
  return {
    carnet: '00-0000-1000',
    name: 'Ana López',
    program: null,
    np1: null,
    np2: 65,
    final_grade: null,
    final_is_definitive: false,
    final_top: null,
    final_percentile: null,
    passed: null,
    points_needed_in_p2: null,
    mathematically_possible: null,
    outcome: 'InProgress',
    attendance_right: 'no_data',
    official_final: null,
    computed_final: null,
    final_source: 'missing',
    final_discrepancy: null,
    attendance_pct: null,
    ...patch,
  };
}

function partial2(
  patch: Partial<PartialAnalysis['students'][number]> = {},
): PartialAnalysis {
  return {
    metadata,
    evaluations: [],
    students: [
      {
        carnet: '00-0000-1000',
        name: 'Ana López',
        email: null,
        program: null,
        np: 65,
        np_source: 'computed',
        official_np: null,
        computed_np: 65,
        declared_total: 100,
        grades: [],
        lost_points: 35,
        level: 'low',
        percentile: 50,
        top: 2,
        in_progress: false,
        official_final: null,
        points_needed_in_p2: 74,
        mathematically_possible: true,
        ...patch,
      },
    ],
    class: {
      student_count: 1,
      evaluation_count: 0,
      declared_total: 100,
      evaluated_total: 100,
      overall_average: 65,
      overall_std_dev: null,
      in_progress_count: 0,
    },
    warnings: [],
  };
}

function course(
  students: CourseStudentSummary[],
  partial: PartialAnalysis,
  partial1: PartialAnalysis | null = null,
): CourseAnalysis {
  return {
    metadata,
    partial1,
    partial2: partial,
    attendance1: null,
    attendance2: null,
    students,
    class: {
      student_count: students.length,
      partial1_students: partial1 ? students.length : 0,
      partial2_students: students.length,
      approved_count: 0,
      failed_count: 0,
      in_progress_count: students.length,
      attendance_right_lost_count: 0,
      average_final: null,
      finals_are_definitive: false,
    },
  };
}

function projectionFixture(): ClassProjection {
  return {
    phase: 'partial2',
    partial1_status: 'closed',
    partial2_status: 'open',
    planned_total: 100,
    observed_weight: 55,
    pending_weight: 45,
    data_status: 'partial',
    students: [
      {
        carnet: '00-0000-1000',
        name: 'Ana López',
        phase: 'partial2',
        np1: 88,
        np2_current: 29,
        np2_evaluated: 55,
        np2_lost: 26,
        np2_max_achievable: 74,
        final_grade: 59,
        passed: false,
        need_remaining: 22,
        remaining_min: 0,
        remaining_max: 35,
        required_rate_low: 22 / 35,
        required_rate_high: null,
        required_percentile: null,
        percentile_n: 0,
        percentile_provisional: false,
        scenarios: [],
        status: 'conditional',
        notes: [],
      },
    ],
  };
}

describe('student rows with only the second partial', () => {
  it('keeps the second partial when the final grade is unavailable', () => {
    const rows = buildStudentRows(
      course([courseStudent()], partial2()),
      2,
      partial2(),
      null,
    );

    expect(rows[0]).toMatchObject({
      np1: null,
      np2: 65,
      final_grade: null,
      rangeValue: 65,
      lostPoints: 35,
      availablePoints: 100,
      performanceLevel: 'low',
      attendanceRight: 'no_data',
    });
  });

  it('does not turn an in-progress partial into a zero', () => {
    const rows = buildStudentRows(
      course(
        [courseStudent({ np2: 0 })],
        partial2({ np: 0, in_progress: true }),
      ),
      2,
      partial2({ np: 0, in_progress: true }),
      null,
    );

    expect(rows[0]).toMatchObject({
      np1: null,
      np2: null,
      final_grade: null,
      rangeValue: null,
      lostPoints: null,
      performanceLevel: 'no_data',
    });
  });
});

describe('student rows with a projection', () => {
  it('uses the remaining points instead of the raw final grade', () => {
    const p1 = partial2({ np: 88 });
    const p2 = partial2({ np: 29 });
    const rows = buildStudentRows(
      course(
        [
          courseStudent({
            np1: 88,
            np2: 29,
            final_grade: 59,
            points_needed_in_p2: 51,
          }),
        ],
        p2,
        p1,
      ),
      2,
      p2,
      null,
      projectionFixture(),
    );

    expect(rows[0]).toMatchObject({
      np1: 88,
      np2: 29,
      projectionStatus: 'conditional',
      projectionLabel: 'Condicional',
      needRemaining: 22,
      remainingMax: 35,
      final_is_definitive: false,
    });
    expect(countStudentProjections(rows)).toMatchObject({
      assured: 0,
      conditional: 1,
      feasible: 0,
      risky: 0,
      impossible: 0,
      unknown: 0,
    });

    const attention = selectStudentRows(rows, {
      search: '',
      projectionFilter: 'risk',
      statusMode: 'projection',
      attendanceFilter: 'all',
      rangeKey: null,
      range: null,
      deltaFilter: null,
      sort: { key: 'name', direction: 'asc' },
    });
    expect(attention).toHaveLength(1);

    const feasible = selectStudentRows(rows, {
      search: '',
      projectionFilter: 'feasible',
      statusMode: 'projection',
      attendanceFilter: 'all',
      rangeKey: null,
      range: null,
      deltaFilter: null,
      sort: { key: 'name', direction: 'asc' },
    });
    expect(feasible).toHaveLength(0);
  });

  it('sorts rows by projection severity', () => {
    const p2Base = partial2();
    const p2 = {
      ...p2Base,
      students: [
        p2Base.students[0],
        {
          ...p2Base.students[0],
          carnet: '00-0000-1001',
          name: 'Bruno',
          np: 10,
        },
      ],
      class: { ...p2Base.class, student_count: 2 },
    };
    const projection = projectionFixture();
    projection.students = [
      projection.students[0],
      {
        ...projection.students[0],
        carnet: '00-0000-1001',
        name: 'Bruno',
        status: 'impossible',
        need_remaining: 90,
        remaining_max: 35,
      },
    ];

    const rows = buildStudentRows(
      course(
        [
          courseStudent(),
          courseStudent({ carnet: '00-0000-1001', name: 'Bruno' }),
        ],
        p2,
        partial2({ np: 88 }),
      ),
      2,
      p2,
      null,
      projection,
    );

    const sorted = selectStudentRows(rows, {
      search: '',
      projectionFilter: 'all',
      statusMode: 'projection',
      attendanceFilter: 'all',
      rangeKey: null,
      range: null,
      deltaFilter: null,
      sort: { key: 'projection', direction: 'asc' },
    });

    expect(sorted.map((row) => row.carnet)).toEqual([
      '00-0000-1001',
      '00-0000-1000',
    ]);
  });
});

describe('student table columns by partial', () => {
  const availability = { np1: true, np2: true };

  it('shows only the selected partial and labels its top', () => {
    expect(resolveNpColumns(1, false, availability)).toEqual({
      np1: true,
      np2: false,
    });
    expect(resolveNpColumns(2, false, availability)).toEqual({
      np1: false,
      np2: true,
    });
    expect(topColumnLabel(1)).toBe('Top P1');
    expect(topColumnLabel(2)).toBe('Top P2');
  });

  it('keeps both partials in the final view', () => {
    expect(resolveNpColumns('final', false, availability)).toEqual({
      np1: true,
      np2: true,
    });
    expect(topColumnLabel('final')).toBe('Top final');
  });

  it('honors compact density and missing partial data', () => {
    expect(resolveNpColumns(1, true, availability)).toEqual({
      np1: false,
      np2: false,
    });
    expect(resolveNpColumns(1, false, { np1: false, np2: true })).toEqual({
      np1: false,
      np2: false,
    });
  });

  it('shows outcome columns only in the final view', () => {
    expect(resolveOutcomeColumns(1, 'projection')).toEqual({
      needed: false,
      projection: false,
    });
    expect(resolveOutcomeColumns(2, 'projection')).toEqual({
      needed: false,
      projection: false,
    });
    expect(resolveOutcomeColumns('final', 'projection')).toEqual({
      needed: true,
      projection: true,
    });
    expect(resolveOutcomeColumns('final', 'final')).toEqual({
      needed: false,
      projection: false,
    });
    expect(resolveOutcomeColumns('final', 'none')).toEqual({
      needed: false,
      projection: false,
    });
  });

  it('normalizes the sort away from a hidden partial column', () => {
    expect(normalizeStudentSort({ key: 'np2', direction: 'desc' }, 1)).toEqual({
      key: 'np1',
      direction: 'desc',
    });
    expect(normalizeStudentSort({ key: 'np1', direction: 'asc' }, 2)).toEqual({
      key: 'np2',
      direction: 'asc',
    });
    expect(normalizeStudentSort({ key: 'top', direction: 'asc' }, 2)).toEqual({
      key: 'top',
      direction: 'asc',
    });
    expect(
      normalizeStudentSort({ key: 'final', direction: 'desc' }, 1, 'np1'),
    ).toEqual({ key: 'np1', direction: 'desc' });
    expect(
      normalizeStudentSort({ key: 'final', direction: 'desc' }, 1, 'final'),
    ).toEqual({ key: 'final', direction: 'desc' });
    expect(
      normalizeStudentSort({ key: 'level', direction: 'asc' }, 'final', 'final'),
    ).toEqual({ key: 'final', direction: 'asc' });
    expect(
      normalizeStudentSort({ key: 'lost', direction: 'desc' }, 'final', 'name'),
    ).toEqual({ key: 'name', direction: 'desc' });
  });
});

describe('student top positions', () => {
  it('maps the top of the selected partial', () => {
    const rows = buildStudentRows(
      course([courseStudent()], partial2()),
      2,
      partial2(),
      null,
    );

    expect(rows[0].top).toBe(2);
  });

  it('sorts by top ascending and leaves students without a top last', () => {
    const base = partial2();
    const partial = {
      ...base,
      students: [
        { ...base.students[0], carnet: '00-0000-1000', top: 2 },
        {
          ...base.students[0],
          carnet: '00-0000-1001',
          name: 'Bruno',
          top: 1,
        },
        {
          ...base.students[0],
          carnet: '00-0000-1002',
          name: 'Carla',
          top: null,
          in_progress: true,
        },
      ],
      class: {
        ...base.class,
        student_count: 3,
        in_progress_count: 1,
      },
    };
    const rows = buildStudentRows(
      course(
        [
          courseStudent(),
          courseStudent({ carnet: '00-0000-1001', name: 'Bruno' }),
          courseStudent({ carnet: '00-0000-1002', name: 'Carla' }),
        ],
        partial,
      ),
      2,
      partial,
      null,
    );

    const sorted = selectStudentRows(rows, {
      search: '',
      projectionFilter: 'all',
      statusMode: 'none',
      attendanceFilter: 'all',
      rangeKey: null,
      range: null,
      deltaFilter: null,
      sort: { key: 'top', direction: 'asc' },
    });

    expect(sorted.map((row) => row.carnet)).toEqual([
      '00-0000-1001',
      '00-0000-1000',
      '00-0000-1002',
    ]);
  });

  it('uses the final top only when finals are definitive', () => {
    const p1 = partial2({ np: 80, top: 1 });
    const p2 = partial2({ np: 70, top: 2 });
    const base = course(
      [
        courseStudent({
          np1: 80,
          np2: 70,
          final_grade: 75,
          final_is_definitive: true,
          final_top: 1,
        }),
      ],
      p2,
      p1,
    );
    const definitive = {
      ...base,
      class: { ...base.class, finals_are_definitive: true },
    };

    const provisionalRows = buildStudentRows(base, 'final', null, null);
    const definitiveRows = buildStudentRows(definitive, 'final', null, null);

    expect(provisionalRows[0].top).toBeNull();
    expect(definitiveRows[0].top).toBe(1);
  });
});

describe('student table sorting state', () => {
  it('marks the active column as ascending', () => {
    const sort: StudentSort = { key: 'final', direction: 'asc' };
    expect(ariaSortFor(sort, 'final')).toBe('ascending');
  });

  it('marks the active column as descending', () => {
    const sort: StudentSort = { key: 'final', direction: 'desc' };
    expect(ariaSortFor(sort, 'final')).toBe('descending');
  });

  it('marks unrelated columns without sort', () => {
    const sort: StudentSort = { key: 'final', direction: 'desc' };
    expect(ariaSortFor(sort, 'name')).toBe('none');
    expect(ariaSortFor(sort, 'np1')).toBe('none');
    expect(ariaSortFor(sort, 'attendance')).toBe('none');
  });
});
