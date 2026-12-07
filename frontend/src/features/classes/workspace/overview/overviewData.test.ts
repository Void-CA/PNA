import { describe, expect, it } from 'vitest';

import type {
  CourseAnalysis,
  CourseStudentSummary,
} from '@/features/classes/contracts/course';
import type {
  PartialAnalysis,
  StudentPartialSummary,
} from '@/features/classes/contracts/gradebook';

import { buildFinalComparison } from './overviewData';

function partialStudent(
  np: number,
  in_progress = false,
): StudentPartialSummary {
  return { np, in_progress } as StudentPartialSummary;
}

function partial(students: StudentPartialSummary[]): PartialAnalysis {
  return { students } as PartialAnalysis;
}

function course({
  partial1 = null,
  partial2 = null,
  finals = [],
}: {
  partial1?: PartialAnalysis | null;
  partial2?: PartialAnalysis | null;
  finals?: (number | null)[];
}): CourseAnalysis {
  return {
    partial1,
    partial2,
    students: finals.map(
      (final_grade) => ({ final_grade }) as CourseStudentSummary,
    ),
  } as CourseAnalysis;
}

describe('buildFinalComparison', () => {
  it('summarizes min, average, max and count per partial', () => {
    const result = buildFinalComparison(
      course({
        partial1: partial([
          partialStudent(100),
          partialStudent(97),
          partialStudent(0, true),
        ]),
        partial2: partial([partialStudent(80), partialStudent(60)]),
        finals: [98, 85, null],
      }),
    );

    expect(result).toEqual([
      {
        name: 'Primer parcial',
        partial: 1,
        min: 97,
        average: 98.5,
        max: 100,
        count: 2,
      },
      {
        name: 'Segundo parcial',
        partial: 2,
        min: 60,
        average: 70,
        max: 80,
        count: 2,
      },
      {
        name: 'Final',
        partial: 'final',
        min: 85,
        average: 91.5,
        max: 98,
        count: 2,
      },
    ]);
  });

  it('returns empty summaries when there are no grades', () => {
    const result = buildFinalComparison(course({ finals: [null] }));

    expect(result.map((entry) => entry.average)).toEqual([null, null, null]);
    expect(result.map((entry) => entry.count)).toEqual([0, 0, 0]);
  });

  it('handles a single grade and tied grades', () => {
    const result = buildFinalComparison(
      course({
        partial1: partial([partialStudent(70)]),
        partial2: partial([partialStudent(70), partialStudent(70)]),
        finals: [70],
      }),
    );

    expect(result[0]).toMatchObject({
      min: 70,
      average: 70,
      max: 70,
      count: 1,
    });
    expect(result[1]).toMatchObject({
      min: 70,
      average: 70,
      max: 70,
      count: 2,
    });
    expect(result[2]).toMatchObject({
      min: 70,
      average: 70,
      max: 70,
      count: 1,
    });
  });
});
