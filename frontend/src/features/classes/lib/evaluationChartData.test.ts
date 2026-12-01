import { describe, expect, it } from 'vitest';

import type { EvaluationSummary } from '@/features/classes/contracts/gradebook';

import { buildEvaluationChartData } from './evaluationChartData';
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
    highest_score: 14,
    lowest_score: 2,
    evaluated_count: 25,
    missing_count: 3,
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

describe('evaluation chart data', () => {
  it('normalizes the average and observed range against the maximum', () => {
    const [row] = buildEvaluationChartData([
      evaluation({ id: 'eval-1', name: 'Parcial 1' }),
    ]);

    expect(row).toMatchObject({
      id: 'eval-1',
      fullName: 'Parcial 1',
      promedio: 7,
      minimo: 2,
      maximoObservado: 14,
      maximo: 15,
      brecha: 8,
      evaluados: 25,
      sinNota: 3,
      maxInferido: false,
      maxDesconocido: false,
    });
    expect(row.promedioPct).toBeCloseTo(46.67, 2);
    expect(row.minimoPct).toBeCloseTo(13.33, 2);
    expect(row.maximoObservadoPct).toBeCloseTo(93.33, 2);
    expect(row.brechaPct).toBeCloseTo(53.33, 2);
  });

  it('marks an inferred maximum and normalizes against it', () => {
    const [row] = buildEvaluationChartData([
      evaluation({
        id: 'eval-1',
        name: 'Examen',
        kind: 'exam',
        max_score: 14,
        max_score_source: 'observed',
        average: 7,
        highest_score: 14,
        lowest_score: 2,
      }),
    ]);

    expect(row.maxInferido).toBe(true);
    expect(row.maxDesconocido).toBe(false);
    expect(row.maximo).toBe(14);
    expect(row.promedioPct).toBe(50);
    expect(row.maximoObservadoPct).toBe(100);
  });

  it('leaves percentages empty when the maximum is unknown', () => {
    const [row] = buildEvaluationChartData([
      evaluation({
        id: 'eval-1',
        name: 'Parcial 1',
        max_score: null,
        max_score_source: 'unknown',
      }),
    ]);

    expect(row.maxDesconocido).toBe(true);
    expect(row.maximo).toBeNull();
    expect(row.promedioPct).toBeNull();
    expect(row.minimoPct).toBeNull();
    expect(row.maximoObservadoPct).toBeNull();
    expect(row.brecha).toBeNull();
    expect(row.brechaPct).toBeNull();
    // Los valores absolutos siguen disponibles para el tooltip.
    expect(row.promedio).toBe(7);
    expect(row.minimo).toBe(2);
    expect(row.maximoObservado).toBe(14);
  });

  it('keeps the average visible when only the observed range is missing', () => {
    const [row] = buildEvaluationChartData([
      evaluation({
        id: 'eval-1',
        name: 'Parcial 1',
        highest_score: null,
        lowest_score: null,
      }),
    ]);

    expect(row.promedioPct).toBeCloseTo(46.67, 2);
    expect(row.minimoPct).toBeNull();
    expect(row.maximoObservadoPct).toBeNull();
  });

  it('clamps percentages when an observed score exceeds the maximum', () => {
    const [row] = buildEvaluationChartData([
      evaluation({
        id: 'eval-1',
        name: 'Parcial 1',
        max_score: 10,
        highest_score: 12,
      }),
    ]);

    expect(row.maximoObservadoPct).toBe(100);
    expect(row.brecha).toBe(3);
  });

  it('omits evaluations without grades', () => {
    const data = buildEvaluationChartData([
      evaluation({ id: 'eval-1', name: 'Examen', applied: false }),
    ]);

    expect(data).toEqual([]);
  });

  it('keeps the exam identity for visual differentiation', () => {
    const [row] = buildEvaluationChartData([
      evaluation({ id: 'eval-1', name: 'Examen', kind: 'exam' }),
    ]);

    expect(row.kind).toBe('exam');
  });
});
