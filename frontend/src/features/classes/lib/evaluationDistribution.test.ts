import { describe, expect, it } from 'vitest';

import type { EvaluationRole } from '@/features/classes/contracts/analytics';
import type {
  EvaluationSummary,
  GradeValue,
  PartialAnalysis,
  StudentPartialSummary,
} from '@/features/classes/contracts/gradebook';

import {
  buildEvaluationDistributions,
  type BuildEvaluationDistributionsOptions,
  type EvaluationDistribution,
} from './evaluationDistribution';

function evaluation(
  overrides: Partial<EvaluationSummary> &
    Pick<EvaluationSummary, 'id' | 'name'>,
): EvaluationSummary {
  return {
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
    ...overrides,
  };
}

function student(
  carnet: string,
  grades: GradeValue[],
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
    grades,
    lost_points: null,
    progress_pct: null,
    percentile: null,
    risk: 'on_track',
    status: 'InProgress',
    official_final: null,
    points_needed_in_p2: 0,
    mathematically_possible: true,
  };
}

function partial(
  evaluations: EvaluationSummary[],
  students: StudentPartialSummary[],
): PartialAnalysis {
  return {
    metadata: {} as PartialAnalysis['metadata'],
    evaluations,
    students,
    class: {} as PartialAnalysis['class'],
    warnings: [],
  };
}

function build(
  evaluations: EvaluationSummary[],
  students: StudentPartialSummary[],
  options?: BuildEvaluationDistributionsOptions,
): EvaluationDistribution[] {
  return buildEvaluationDistributions(partial(evaluations, students), options);
}

function distribution(
  grades: GradeValue[],
  overrides: Partial<EvaluationSummary> = {},
  options?: BuildEvaluationDistributionsOptions,
): EvaluationDistribution {
  const evalRow = evaluation({ id: 'e1', name: 'Evaluación', ...overrides });
  const students = grades.map((grade, index) =>
    student(`s${index}`, [grade]),
  );
  return build([evalRow], students, options)[0];
}

function distributionFromValues(
  values: number[],
  overrides: Partial<EvaluationSummary> = {},
  options?: BuildEvaluationDistributionsOptions,
): EvaluationDistribution {
  return distribution(values.map(num), overrides, options);
}

const num = (value: number): GradeValue => ({ status: 'numeric', value });
const frac = (obtained: number, total: number): GradeValue => ({
  status: 'fraction',
  value: { obtained, total },
});
const label = (value: string): GradeValue => ({ status: 'label', value });
const withdrawn: GradeValue = { status: 'withdrawn' };
const absent: GradeValue = { status: 'absent' };
const notRecorded: GradeValue = { status: 'not_recorded' };

const componentRoles = new Map<string, EvaluationRole>([['e1', 'component']]);

const sum = (values: number[] | null): number =>
  values?.reduce((total, value) => total + value, 0) ?? 0;

describe('evaluation distribution contract', () => {
  describe('valid distributions and canonical bins', () => {
    it('classifies a spread distribution as valid and computes 10 bins', () => {
      const row = distributionFromValues([
        10, 20, 30, 40, 50, 60, 70, 80, 90, 100,
      ]);

      expect(row.state).toBe('valid');
      expect(row.diagnostics.observedCount).toBe(10);
      expect(row.diagnostics.numericCount).toBe(10);
      expect(row.diagnostics.validCount).toBe(10);
      expect(row.diagnostics.anomalyCount).toBe(0);
      expect(row.diagnostics.missingCount).toBe(0);
      expect(row.diagnostics.labelCount).toBe(0);
      expect(row.diagnostics.withdrawnCount).toBe(0);
      expect(row.diagnostics.eligibleCount).toBeNull();
      expect(row.diagnostics.eligibilitySource).toBe('unknown');
      expect(row.diagnostics.coverage).toBeNull();
      expect(row.diagnostics.sampleSufficient).toBe(true);
      expect(row.bins10).toEqual([0, 1, 1, 1, 1, 1, 1, 1, 1, 2]);
      expect(sum(row.bins10)).toBe(10);
      expect(row.diagnostics.maxShare).toBeCloseTo(0.2);
      expect(row.meanPct).toBe(55);
      expect(row.medianPct).toBe(55);
      expect(row.deviationPct).not.toBeNull();
    });

    it('uses bin boundaries [0,10) ... [90,100]', () => {
      const row = distributionFromValues([
        0, 9.999, 10, 19.999, 20, 79.999, 80, 89.999, 90, 100,
      ]);

      expect(row.state).toBe('valid');
      expect(row.bins10).toEqual([2, 2, 1, 0, 0, 0, 0, 1, 2, 2]);
      expect(sum(row.bins10)).toBe(10);
    });

    it('keeps fraction scores and known maxima in the same normalized set', () => {
      const row = distribution(
        [
          frac(5, 10),
          frac(6, 10),
          frac(7, 10),
          frac(8, 10),
          frac(9, 10),
          frac(10, 10),
          frac(5.5, 10),
          frac(6.5, 10),
          frac(7.5, 10),
          frac(8.5, 10),
        ],
        { max_score: 10 },
      );

      expect(row.maxConfidence).toBe('known');
      expect(row.diagnostics.validCount).toBe(10);
      expect(row.meanPct).toBeCloseTo(73);
      expect(row.bins10).toEqual([0, 0, 0, 0, 0, 2, 2, 2, 2, 2]);
    });
  });

  describe('concentration and thresholds', () => {
    it('classifies a 90% concentration as concentrated', () => {
      const row = distributionFromValues([
        ...Array<number>(17).fill(95),
        50,
      ]);

      expect(row.state).toBe('concentrated');
      expect(row.diagnostics.maxShare).toBeCloseTo(17 / 18);
      expect(row.bins10?.[5]).toBe(1);
      expect(row.bins10?.[9]).toBe(17);
    });

    it('applies the concentration threshold inclusively', () => {
      const nineOfTen = distributionFromValues([
        ...Array<number>(9).fill(95),
        50,
      ]);
      expect(nineOfTen.diagnostics.maxShare).toBeCloseTo(0.9);
      expect(nineOfTen.state).toBe('concentrated');

      const eightOfTen = distributionFromValues([
        ...Array<number>(8).fill(95),
        50,
        40,
      ]);
      expect(eightOfTen.diagnostics.maxShare).toBeCloseTo(0.8);
      expect(eightOfTen.state).toBe('valid');

      const strict = distributionFromValues(
        [...Array<number>(9).fill(95), 50],
        {},
        { thresholds: { concentrationShare: 0.95 } },
      );
      expect(strict.state).toBe('valid');
    });

    it('keeps the canonical 10-bin state when thresholds change', () => {
      const row = distributionFromValues([
        ...Array<number>(9).fill(95),
        50,
      ]);

      expect(row.bins10).toHaveLength(10);
      expect(row.state).toBe('concentrated');
    });
  });

  describe('all-zero, single value and unknown maxima', () => {
    it('classifies all zeros as all_zero without a histogram', () => {
      const row = distributionFromValues(Array<number>(18).fill(0));

      expect(row.state).toBe('all_zero');
      expect(row.diagnostics.allZero).toBe(true);
      expect(row.diagnostics.allEqual).toBe(true);
      expect(row.bins10).toBeNull();
      expect(row.meanPct).toBe(0);
      expect(row.medianPct).toBe(0);
      expect(row.deviationPct).toBe(0);
      expect(row.diagnostics.maxShare).toBe(1);
    });

    it('classifies a non-zero single value as single_value', () => {
      const row = distributionFromValues(Array<number>(18).fill(80));

      expect(row.state).toBe('single_value');
      expect(row.diagnostics.allZero).toBe(false);
      expect(row.diagnostics.allEqual).toBe(true);
      expect(row.bins10).toBeNull();
      expect(row.meanPct).toBe(80);
      expect(row.medianPct).toBe(80);
      expect(row.deviationPct).toBe(0);
    });

    it('does not infer a distribution when the maximum is unknown', () => {
      const row = distributionFromValues(
        [50, 60, 70, 80, 90, 100, 55, 65, 75, 85],
        { max_score: null, max_score_source: 'unknown' },
      );

      expect(row.state).toBe('max_unknown');
      expect(row.maxConfidence).toBe('unknown');
      expect(row.maxScore).toBeNull();
      expect(row.diagnostics.validCount).toBe(0);
      expect(row.diagnostics.anomaliesAssessable).toBe(false);
      expect(row.diagnostics.sampleSufficient).toBe(false);
      expect(row.bins10).toBeNull();
      expect(row.meanPct).toBeNull();
      expect(row.medianPct).toBeNull();
      expect(row.diagnostics.maxShare).toBeNull();
    });

    it('keeps all_zero before max_unknown', () => {
      const row = distributionFromValues(
        Array<number>(10).fill(0),
        { max_score: null, max_score_source: 'unknown' },
      );

      expect(row.state).toBe('all_zero');
      expect(row.maxConfidence).toBe('unknown');
      expect(row.diagnostics.allZero).toBe(true);
      expect(row.diagnostics.validCount).toBe(0);
      expect(row.bins10).toBeNull();
      expect(row.meanPct).toBeNull();
    });

    it('keeps single_value before max_unknown', () => {
      const row = distributionFromValues(
        Array<number>(10).fill(80),
        { max_score: null, max_score_source: 'unknown' },
      );

      expect(row.state).toBe('single_value');
      expect(row.maxConfidence).toBe('unknown');
      expect(row.diagnostics.allEqual).toBe(true);
      expect(row.bins10).toBeNull();
      expect(row.meanPct).toBeNull();
    });

    it('marks an inferred maximum as provisional', () => {
      const row = distributionFromValues(
        [45, 50, 55, 60, 65, 70, 75, 80, 85, 90],
        { max_score: 90, max_score_source: 'observed' },
      );

      expect(row.maxConfidence).toBe('inferred');
      expect(row.maxScore).toBe(90);
      expect(row.state).toBe('valid');
      expect(row.bins10).not.toBeNull();
      expect(sum(row.bins10)).toBe(10);
    });

    it('treats zero or unknown maxima as unknown without dividing', () => {
      const zeroMax = distributionFromValues(
        [50, 60, 70, 80, 90, 100, 55, 65, 75, 85],
        { max_score: 0, max_score_source: 'fraction' },
      );
      expect(zeroMax.state).toBe('max_unknown');
      expect(zeroMax.maxScore).toBeNull();
      expect(zeroMax.maxConfidence).toBe('unknown');

      const sourceUnknown = distributionFromValues(
        [50, 60, 70, 80, 90, 100, 55, 65, 75, 85],
        { max_score: 100, max_score_source: 'unknown' },
      );
      expect(sourceUnknown.state).toBe('max_unknown');
      expect(sourceUnknown.maxScore).toBeNull();
    });
  });

  describe('components, labels and withdrawn', () => {
    it('classifies CEC as component and keeps it out of the instrument state', () => {
      const row = distributionFromValues(
        [10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
        {},
        { roleByEvaluationId: componentRoles },
      );

      expect(row.role).toBe('component');
      expect(row.state).toBe('component');
      expect(row.bins10).not.toBeNull();
    });

    it('classifies a label-only CEC as component without numeric bins', () => {
      const row = distribution(
        Array<GradeValue>(10).fill(label('EXCELENTE')),
        {},
        { roleByEvaluationId: componentRoles },
      );

      expect(row.role).toBe('component');
      expect(row.state).toBe('component');
      expect(row.diagnostics.labelCount).toBe(10);
      expect(row.bins10).toBeNull();
    });

    it('classifies label-only instruments as no_numeric_data', () => {
      const row = distribution(
        Array<GradeValue>(10).fill(label('EXCELENTE')),
      );

      expect(row.state).toBe('no_numeric_data');
      expect(row.diagnostics.labelCount).toBe(10);
      expect(row.diagnostics.numericCount).toBe(0);
      expect(row.diagnostics.allZero).toBe(false);
      expect(row.diagnostics.allEqual).toBe(false);
      expect(row.bins10).toBeNull();
    });

    it('classifies blank records as no_numeric_data and missing', () => {
      const row = distribution(
        Array<GradeValue>(10).fill(notRecorded),
      );

      expect(row.state).toBe('no_numeric_data');
      expect(row.diagnostics.notRecordedCount).toBe(10);
      expect(row.diagnostics.missingCount).toBe(10);
      expect(row.diagnostics.numericCount).toBe(0);
      expect(row.bins10).toBeNull();
    });

    it('separates withdrawn from missing', () => {
      const row = distribution(
        Array<GradeValue>(10).fill(withdrawn),
      );

      expect(row.state).toBe('no_numeric_data');
      expect(row.diagnostics.withdrawnCount).toBe(10);
      expect(row.diagnostics.missingCount).toBe(0);
      expect(row.diagnostics.numericCount).toBe(0);
      expect(row.diagnostics.allZero).toBe(false);
      expect(row.diagnostics.allEqual).toBe(false);
      expect(row.bins10).toBeNull();
    });

    it('counts absent and not recorded inside missing', () => {
      const grades = [
        ...Array<GradeValue>(5).fill(absent),
        ...Array<GradeValue>(5).fill(notRecorded),
      ];
      const row = distribution(grades);

      expect(row.state).toBe('no_numeric_data');
      expect(row.diagnostics.absentCount).toBe(5);
      expect(row.diagnostics.notRecordedCount).toBe(5);
      expect(row.diagnostics.missingCount).toBe(10);
      expect(row.diagnostics.withdrawnCount).toBe(0);
    });

    it('keeps the partition invariant with mixed statuses', () => {
      const grades = [
        num(80),
        num(90),
        label('EXCELENTE'),
        withdrawn,
        absent,
        notRecorded,
        ...Array<GradeValue>(4).fill(num(70)),
      ];
      const row = distribution(grades);

      expect(row.diagnostics.observedCount).toBe(10);
      expect(row.diagnostics.numericCount).toBe(6);
      expect(row.diagnostics.labelCount).toBe(1);
      expect(row.diagnostics.withdrawnCount).toBe(1);
      expect(row.diagnostics.absentCount).toBe(1);
      expect(row.diagnostics.notRecordedCount).toBe(1);
      expect(row.diagnostics.missingCount).toBe(2);
      expect(
        row.diagnostics.numericCount +
          row.diagnostics.labelCount +
          row.diagnostics.withdrawnCount +
          row.diagnostics.missingCount,
      ).toBe(row.diagnostics.observedCount);
    });

    it('keeps a numeric distribution with withdrawn and labels', () => {
      const values = [
        50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 52, 57, 62, 67, 72,
      ];
      const row = distribution([
        ...values.map(num),
        withdrawn,
        withdrawn,
        label('EXCELENTE'),
        label('BUENO'),
      ]);

      expect(row.diagnostics.observedCount).toBe(20);
      expect(row.diagnostics.numericCount).toBe(16);
      expect(row.diagnostics.withdrawnCount).toBe(2);
      expect(row.diagnostics.labelCount).toBe(2);
      expect(row.diagnostics.missingCount).toBe(0);
      expect(row.state).toBe('valid');
      expect(sum(row.bins10)).toBe(16);
    });

    it('keeps all zero with withdrawn separate', () => {
      const row = distribution([
        ...Array<GradeValue>(16).fill(num(0)),
        withdrawn,
        withdrawn,
      ]);

      expect(row.state).toBe('all_zero');
      expect(row.diagnostics.allZero).toBe(true);
      expect(row.diagnostics.withdrawnCount).toBe(2);
      expect(row.diagnostics.missingCount).toBe(0);
      expect(row.bins10).toBeNull();
    });

    it('handles an undefined grade as not recorded', () => {
      const evalRow = evaluation({ id: 'e1', name: 'Evaluación' });
      const rows = build(
        [evalRow],
        [student('s1', []), student('s2', [num(80)]), student('s3', [num(90)])],
      );
      const row = rows[0];

      expect(row.diagnostics.observedCount).toBe(3);
      expect(row.diagnostics.numericCount).toBe(2);
      expect(row.diagnostics.notRecordedCount).toBe(1);
      expect(row.diagnostics.missingCount).toBe(1);
      expect(row.state).toBe('insufficient');
    });
  });

  describe('anomalies', () => {
    it('keeps a valid distribution and excludes anomalies from bins', () => {
      const row = distributionFromValues([
        50, 55, 60, 65, 70, 75, 80, 85, 90, 100, 120, 130,
      ]);

      expect(row.diagnostics.numericCount).toBe(12);
      expect(row.diagnostics.validCount).toBe(10);
      expect(row.diagnostics.anomalyCount).toBe(2);
      expect(row.diagnostics.anomaliesAssessable).toBe(true);
      expect(row.state).toBe('valid');
      expect(sum(row.bins10)).toBe(10);
      expect(row.meanPct).not.toBeNull();
    });

    it('does not classify all-anomalous data as a distribution', () => {
      const row = distributionFromValues(
        Array<number>(10).fill(120),
      );

      expect(row.state).toBe('insufficient');
      expect(row.diagnostics.validCount).toBe(0);
      expect(row.diagnostics.anomalyCount).toBe(10);
      expect(row.bins10).toBeNull();
      expect(row.meanPct).toBeNull();
    });

    it('does not call a distribution uniform when there are anomalies', () => {
      const equalWithAnomalies = distribution([
        ...Array<GradeValue>(16).fill(num(80)),
        num(120),
        num(120),
      ]);

      expect(equalWithAnomalies.diagnostics.validCount).toBe(16);
      expect(equalWithAnomalies.diagnostics.anomalyCount).toBe(2);
      expect(equalWithAnomalies.diagnostics.allEqual).toBe(false);
      expect(equalWithAnomalies.state).toBe('concentrated');
      expect(equalWithAnomalies.bins10?.[8]).toBe(16);
      expect(sum(equalWithAnomalies.bins10)).toBe(16);
    });

    it('does not call all-zero when there are anomalies', () => {
      const zeroWithAnomalies = distribution([
        ...Array<GradeValue>(16).fill(num(0)),
        num(120),
        num(120),
      ]);

      expect(zeroWithAnomalies.diagnostics.allZero).toBe(false);
      expect(zeroWithAnomalies.state).toBe('concentrated');
      expect(zeroWithAnomalies.bins10?.[0]).toBe(16);
      expect(sum(zeroWithAnomalies.bins10)).toBe(16);
    });
  });

  describe('sample sufficiency and precedence', () => {
    it('requires at least 10 valid scores by default', () => {
      const nine = distributionFromValues([
        50, 60, 70, 80, 90, 100, 55, 65, 75,
      ]);
      expect(nine.state).toBe('insufficient');
      expect(nine.diagnostics.sampleSufficient).toBe(false);
      expect(nine.bins10).toBeNull();

      const ten = distributionFromValues([
        50, 60, 70, 80, 90, 100, 55, 65, 75, 85,
      ]);
      expect(ten.state).toBe('valid');
      expect(ten.diagnostics.sampleSufficient).toBe(true);
    });

    it('allows the minimum to be configured', () => {
      const nine = distributionFromValues(
        [50, 60, 70, 80, 90, 100, 55, 65, 75],
        {},
        { thresholds: { minValidCount: 5 } },
      );

      expect(nine.state).toBe('valid');
      expect(nine.diagnostics.sampleSufficient).toBe(true);
    });

    it('does not apply coverage while eligibleCount is null', () => {
      const row = distributionFromValues(
        [50, 60, 70, 80, 90, 100, 55, 65, 75, 85],
        {},
        { thresholds: { minCoverage: 0.99 } },
      );

      expect(row.diagnostics.coverage).toBeNull();
      expect(row.state).toBe('valid');
    });

    it('keeps max_unknown before insufficient', () => {
      const row = distributionFromValues(
        [50, 60, 70, 80, 90],
        { max_score: null, max_score_source: 'unknown' },
      );

      expect(row.state).toBe('max_unknown');
      expect(row.diagnostics.sampleSufficient).toBe(false);
    });

    it('keeps component before all_zero', () => {
      const row = distributionFromValues(
        Array<number>(5).fill(0),
        {},
        { roleByEvaluationId: componentRoles },
      );

      expect(row.state).toBe('component');
      expect(row.diagnostics.allZero).toBe(true);
    });
  });

  describe('source semantics and legacy fields', () => {
    it('does not use applied, all_zero or missing_count from EvaluationSummary', () => {
      const row = distributionFromValues(
        [10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
        {
          applied: false,
          all_zero: true,
          missing_count: 999,
          evaluated_count: 0,
          average: null,
          std_dev: null,
        },
      );

      expect(row.state).toBe('valid');
      expect(row.diagnostics.observedCount).toBe(10);
      expect(row.diagnostics.numericCount).toBe(10);
      expect(row.diagnostics.missingCount).toBe(0);
    });

    it('reports observed population without inventing eligible coverage', () => {
      const row = distributionFromValues(
        [50, 60, 70, 80, 90, 100, 55, 65, 75, 85],
      );

      expect(row.diagnostics.observedCount).toBe(10);
      expect(row.diagnostics.eligibleCount).toBeNull();
      expect(row.diagnostics.eligibilitySource).toBe('unknown');
      expect(row.diagnostics.coverage).toBeNull();
    });

    it('defaults unknown roles to instrument', () => {
      const row = distributionFromValues(
        [50, 60, 70, 80, 90, 100, 55, 65, 75, 85],
      );

      expect(row.role).toBe('instrument');
    });

    it('preserves weight as contextual metadata', () => {
      const row = distributionFromValues(
        [50, 60, 70, 80, 90, 100, 55, 65, 75, 85],
        { weight_percent: 15 },
      );

      expect(row.weightPercent).toBe(15);
    });
  });
});
