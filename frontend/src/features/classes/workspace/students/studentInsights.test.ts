import { describe, expect, it } from 'vitest';

import type { ClassMetadata } from '@/features/classes/contracts/metadata';
import type {
  CourseAnalysis,
  CourseStudentSummary,
} from '@/features/classes/contracts/course';
import type {
  EvaluationSummary,
  GradeValue,
  PartialAnalysis,
  StudentPartialSummary,
} from '@/features/classes/contracts/gradebook';
import { buildProgress } from './studentInsights';

const metadata: ClassMetadata = {
  period: 'IIIC-2026',
  course_code: '0410',
  course_name: 'Tecnologías de la Información',
  group_label: 'Gpo 1',
  year_label: '2026',
  program_label: 'Ingeniería en Sistemas',
  description_lines: [],
};

const CARNET = '00-0000-1000';

function courseStudent(): CourseStudentSummary {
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
  };
}

function student(grades: GradeValue[]): StudentPartialSummary {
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
    grades,
    lost_points: null,
    progress_pct: null,
    percentile: null,
    status: 'InProgress',
    risk: 'no_data',
    official_final: null,
    points_needed_in_p2: 0,
    mathematically_possible: true,
  };
}

function evaluation(
  patch: Partial<EvaluationSummary> = {},
): EvaluationSummary {
  return {
    id: 'e1',
    name: 'Control 1',
    position: 0,
    kind: 'ordinary',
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
  };
}

function partial(
  evaluations: EvaluationSummary[],
  students: StudentPartialSummary[],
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

function course(
  partial1: PartialAnalysis | null,
  partial2: PartialAnalysis | null,
): CourseAnalysis {
  return {
    metadata,
    partial1,
    partial2,
    attendance1: null,
    attendance2: null,
    students: [courseStudent()],
    class: {
      student_count: 1,
      partial1_students: partial1 ? 1 : 0,
      partial2_students: partial2 ? 1 : 0,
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
  };
}

describe('buildProgress', () => {
  it('only returns the evaluations of the requested partial', () => {
    const partial1 = partial(
      [evaluation({ id: 'p1-control', name: 'Control 1' })],
      [student([{ status: 'numeric', value: 80 }])],
    );
    const partial2 = partial(
      [evaluation({ id: 'p2-exam', name: 'Examen final' })],
      [student([{ status: 'numeric', value: 60 }])],
    );

    const first = buildProgress(course(partial1, partial2), CARNET, 1);
    const second = buildProgress(course(partial1, partial2), CARNET, 2);

    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({
      key: 'p1-control',
      label: 'Control 1',
      fullLabel: 'Control 1',
      score: 80,
    });
    expect(second).toHaveLength(1);
    expect(second[0]).toMatchObject({
      key: 'p2-exam',
      label: 'Examen final',
      fullLabel: 'Examen final',
      score: 60,
    });
  });

  it('normalizes the student score and the class average', () => {
    const partial1 = partial(
      [evaluation({ max_score: 50, average: 30 })],
      [student([{ status: 'numeric', value: 40 }])],
    );

    const [point] = buildProgress(course(partial1, null), CARNET, 1);

    expect(point.score).toBe(80);
    expect(point.classAverage).toBe(60);
  });

  it('uses the fraction total when the evaluation has no max score', () => {
    const partial1 = partial(
      [evaluation({ max_score: null, average: 10 })],
      [student([{ status: 'fraction', value: { obtained: 15, total: 20 } }])],
    );

    const [point] = buildProgress(course(partial1, null), CARNET, 1);

    expect(point.score).toBe(75);
    expect(point.classAverage).toBe(50);
  });

  it('skips unapplied evaluations and evaluations without a student score', () => {
    const partial1 = partial(
      [
        evaluation({ id: 'done', name: 'Control 1' }),
        evaluation({ id: 'missing', name: 'Control 2' }),
        evaluation({ id: 'unapplied', name: 'Control 3', applied: false }),
      ],
      [
        student([
          { status: 'numeric', value: 80 },
          { status: 'not_recorded' },
          { status: 'numeric', value: 90 },
        ]),
      ],
    );

    const points = buildProgress(course(partial1, null), CARNET, 1);

    expect(points).toHaveLength(1);
    expect(points[0].key).toBe('done');
  });

  it('returns no points when the partial or the student is missing', () => {
    const partial1 = partial(
      [evaluation()],
      [student([{ status: 'numeric', value: 80 }])],
    );

    expect(buildProgress(course(null, null), CARNET, 1)).toEqual([]);
    expect(
      buildProgress(course(partial1, null), 'otro-carnet', 1),
    ).toEqual([]);
  });
});
