import { describe, expect, it } from 'vitest';

import type {
  EvaluationSummary,
  GradeValue,
  PartialAnalysis,
  StudentPartialSummary,
} from '@/features/classes/contracts/gradebook';
import type {
  DistributionDiagnostics,
  EvaluationDistribution,
} from '@/features/classes/lib/evaluationDistribution';

import { buildRows } from './evaluationData';

function diagnostics(
  overrides: Partial<DistributionDiagnostics> = {},
): DistributionDiagnostics {
  return {
    observedCount: 7,
    eligibleCount: null,
    eligibilitySource: 'unknown',
    numericCount: 7,
    validCount: 7,
    labelCount: 0,
    withdrawnCount: 0,
    absentCount: 0,
    notRecordedCount: 0,
    missingCount: 0,
    anomalyCount: 0,
    anomaliesAssessable: true,
    coverage: null,
    maxShare: 0.3,
    allZero: false,
    allEqual: false,
    sampleSufficient: true,
    ...overrides,
  };
}

function distribution(
  overrides: Partial<EvaluationDistribution> = {},
): EvaluationDistribution {
  return {
    id: 'e1',
    position: 0,
    name: 'Evaluación',
    kind: 'ordinary',
    role: 'instrument',
    weightPercent: null,
    maxScore: 100,
    maxScoreSource: 'fraction',
    maxConfidence: 'known',
    state: 'valid',
    diagnostics: diagnostics(),
    bins10: null,
    meanPct: 70,
    medianPct: 70,
    deviationPct: 10,
    ...overrides,
  };
}

function student(
  carnet: string,
  grade: GradeValue,
): StudentPartialSummary {
  return {
    carnet,
    name: carnet,
    email: null,
    program: null,
    np: 0,
    np_source: 'missing',
    official_np: null,
    computed_np: 0,
    declared_total: 100,
    grades: [grade],
    lost_points: null,
    performance_pct: null,
    percentile: null,
    risk: 'on_track',
    in_progress: true,
    official_final: null,
    points_needed_in_p2: 0,
    mathematically_possible: true,
  };
}

function partial(students: StudentPartialSummary[]): PartialAnalysis {
  return {
    metadata: {} as PartialAnalysis['metadata'],
    evaluations: [
      {
        id: 'e1',
        name: 'Evaluación',
        position: 0,
        kind: 'ordinary',
        max_score: 100,
        max_score_source: 'fraction',
        weight_percent: null,
        average: null,
        std_dev: null,
        highest_score: null,
        lowest_score: null,
        evaluated_count: 0,
        missing_count: 0,
        applied: false,
        all_zero: false,
      } satisfies EvaluationSummary,
    ],
    students,
    class: {} as PartialAnalysis['class'],
    warnings: [],
  };
}

const num = (value: number): GradeValue => ({ status: 'numeric', value });
const label = (value: string): GradeValue => ({ status: 'label', value });
const withdrawn: GradeValue = { status: 'withdrawn' };
const absent: GradeValue = { status: 'absent' };
const notRecorded: GradeValue = { status: 'not_recorded' };

describe('evaluation detail rows', () => {
  it('normalizes with the contract maximum and compares against meanPct', () => {
    const rows = buildRows(
      partial([
        student('s1', num(80)),
        student('s2', num(60)),
      ]),
      { position: 0 },
      distribution(),
    );

    expect(rows).toHaveLength(2);
    expect(rows[0].pct).toBe(80);
    expect(rows[0].aboveAverage).toBe(true);
    expect(rows[1].pct).toBe(60);
    expect(rows[1].aboveAverage).toBe(false);
    expect(rows[0].state).toBe('numeric');
  });

  it('leaves percentages empty when the maximum is unknown', () => {
    const rows = buildRows(
      partial([student('s1', num(80)), student('s2', num(90))]),
      { position: 0 },
      distribution({
        maxScore: null,
        maxConfidence: 'unknown',
        meanPct: null,
        medianPct: null,
        deviationPct: null,
        diagnostics: diagnostics({
          validCount: 0,
          anomaliesAssessable: false,
        }),
      }),
    );

    expect(rows.every((row) => row.pct === null)).toBe(true);
    expect(rows.every((row) => !row.aboveAverage)).toBe(true);
  });

  it('keeps labels, withdrawn, absent and missing as distinct states', () => {
    const rows = buildRows(
      partial([
        student('s1', label('EXCELENTE')),
        student('s2', withdrawn),
        student('s3', absent),
        student('s4', notRecorded),
      ]),
      { position: 0 },
      distribution(),
    );

    expect(rows.map((row) => row.state)).toEqual([
      'label',
      'withdrawn',
      'absent',
      'not_recorded',
    ]);
    expect(rows.find((row) => row.state === 'label')?.label).toBe(
      'EXCELENTE',
    );
    expect(rows.every((row) => row.pct === null)).toBe(true);
  });

  it('marks out-of-range scores as anomalies instead of comparing them', () => {
    const rows = buildRows(
      partial([student('s1', num(120)), student('s2', num(80))]),
      { position: 0 },
      distribution({
        diagnostics: diagnostics({ anomalyCount: 1 }),
      }),
    );

    const anomalyRow = rows.find((row) => row.carnet === 's1');
    expect(anomalyRow?.pct).toBe(120);
    expect(anomalyRow?.anomaly).toBe(true);
    expect(anomalyRow?.aboveAverage).toBe(false);
  });
});
