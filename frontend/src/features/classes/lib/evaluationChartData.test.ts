import { describe, expect, it } from 'vitest';

import type { EvaluationSummary } from '@/features/classes/contracts/gradebook';

import { buildEvaluationAverageData } from './evaluationChartData';
import {
  compactEvaluationLabels,
  shortEvaluationName,
} from './evaluationLabels';

function evaluation(
  overrides: Partial<EvaluationSummary> & Pick<EvaluationSummary, 'id' | 'name'>,
): EvaluationSummary {
  return {
    position: 0,
    kind: 'ordinary',
    max_score: 15,
    max_score_source: 'fraction',
    weight_percent: null,
    average: 7,
    std_dev: null,
    highest_score: null,
    lowest_score: null,
    evaluated_count: 25,
    missing_count: 0,
    applied: true,
    all_zero: false,
    ...overrides,
  };
}

describe('evaluation chart labels', () => {
  it('keeps the compact form for unique names', () => {
    expect(shortEvaluationName('Base de datos relacional')).toBe(
      'Base de dato…',
    );
    expect(shortEvaluationName('Examen')).toBe('Examen');
  });

  it('disambiguates names that share the same prefix', () => {
    const labels = compactEvaluationLabels([
      'Infraestructura de un servicio con contenedores',
      'Infraestructura con máquinas virtuales',
    ]);

    expect(new Set(labels).size).toBe(2);
    expect(labels[0]).toContain('contenedores');
    expect(labels[1]).toContain('virtuales');
  });
});

describe('evaluation average chart data', () => {
  it('uses unique keys and full names even when short labels collide', () => {
    const data = buildEvaluationAverageData([
      evaluation({
        id: 'eval-1',
        name: 'Infraestructura de un servicio con contenedores',
        average: 14.36,
      }),
      evaluation({
        id: 'eval-2',
        name: 'Infraestructura con máquinas virtuales',
        average: 6.96,
      }),
    ]);

    expect(data).toHaveLength(2);
    expect(new Set(data.map((row) => row.key)).size).toBe(2);
    expect(new Set(data.map((row) => row.label)).size).toBe(2);
    expect(data[0].fullName).toBe(
      'Infraestructura de un servicio con contenedores',
    );
    expect(data[1].fullName).toBe('Infraestructura con máquinas virtuales');
    expect(data[1].promedio).toBeCloseTo(6.96);
    expect(data[1].faltante).toBeCloseTo(8.04);
  });

  it('omits evaluations without grades', () => {
    const data = buildEvaluationAverageData([
      evaluation({ id: 'eval-1', name: 'Examen', applied: false }),
    ]);

    expect(data).toEqual([]);
  });

  it('keeps the exam identity for visual differentiation', () => {
    const data = buildEvaluationAverageData([
      evaluation({ id: 'eval-1', name: 'Examen', kind: 'exam' }),
    ]);

    expect(data[0].kind).toBe('exam');
  });
});
