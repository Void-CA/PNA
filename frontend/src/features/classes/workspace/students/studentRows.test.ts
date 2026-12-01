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
  countStudentRisks,
  selectStudentRows,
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
        progress_pct: 65,
        percentile: 50,
        status: 'Warning',
        risk: 'attention',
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
      overall_average: 65,
      overall_std_dev: null,
      approved_count: 0,
      failed_count: 0,
      on_track_count: 0,
      warning_count: 1,
      critical_count: 0,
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
      attention_count: 0,
      at_risk_count: 0,
      high_risk_count: 0,
      risk_count: 0,
      no_data_count: students.length,
      attendance_right_lost_count: 0,
      average_final: null,
      finals_are_definitive: false,
    },
  };
}

function projectionFixture(): ClassProjection {
  return {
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
  it('uses the second partial as the risk basis when the final grade is unavailable', () => {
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
      academicRisk: 'attention',
      academicRiskBasis: 'partial',
      rangePct: 65,
      attendanceRight: 'no_data',
    });
  });

  it('does not turn an in-progress partial into a zero', () => {
    const rows = buildStudentRows(
      course(
        [courseStudent({ np2: 0 })],
        partial2({ np: 0, progress_pct: 0, status: 'InProgress', risk: 'no_data' }),
      ),
      2,
      partial2({ np: 0, progress_pct: 0, status: 'InProgress', risk: 'no_data' }),
      null,
    );

    expect(rows[0]).toMatchObject({
      np1: null,
      np2: null,
      final_grade: null,
      academicRisk: 'no_data',
      academicRiskBasis: 'partial',
      rangePct: null,
    });
  });

  it('separates known risks from missing data in the summary counts', () => {
    const rows = buildStudentRows(
      course(
        [courseStudent(), courseStudent({ carnet: '00-0000-1001', name: 'Bruno' })],
        {
          ...partial2(),
          students: [
            partial2().students[0],
            {
              ...partial2().students[0],
              carnet: '00-0000-1001',
              name: 'Bruno',
              np: 0,
              progress_pct: 0,
              status: 'InProgress',
              risk: 'no_data',
            },
          ],
          class: { ...partial2().class, student_count: 2 },
        },
      ),
      2,
      {
        ...partial2(),
        students: [
          partial2().students[0],
          {
            ...partial2().students[0],
            carnet: '00-0000-1001',
            name: 'Bruno',
            np: 0,
            progress_pct: 0,
            status: 'InProgress',
            risk: 'no_data',
          },
        ],
        class: { ...partial2().class, student_count: 2 },
      },
      null,
    );

    expect(countStudentRisks(rows)).toMatchObject({
      attention: 1,
      noData: 1,
      known: 1,
      attendanceKnown: 0,
      attendanceNoData: 2,
    });
  });
});

describe('student rows with a projection', () => {
  it('uses the remaining points instead of the raw final grade', () => {
    const p1 = partial2({ np: 88, progress_pct: 88 });
    const p2 = partial2({ np: 29, progress_pct: (29 / 55) * 100 });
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
      riskFilter: 'all',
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
      riskFilter: 'all',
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
          progress_pct: 10,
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
        partial2({ np: 88, progress_pct: 88 }),
      ),
      2,
      p2,
      null,
      projection,
    );

    const sorted = selectStudentRows(rows, {
      search: '',
      riskFilter: 'all',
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
