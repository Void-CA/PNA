import { describe, expect, it } from 'vitest';

import type {
  DistributionDiagnostics,
  DistributionState,
  EvaluationDistribution,
} from '@/features/classes/lib/evaluationDistribution';

import { buildMeanChartData, isMeanChartable } from './meanChartData';

function diagnostics(
  overrides: Partial<DistributionDiagnostics> = {},
): DistributionDiagnostics {
  return {
    observedCount: 20,
    eligibleCount: null,
    eligibilitySource: 'unknown',
    numericCount: 20,
    validCount: 20,
    labelCount: 0,
    withdrawnCount: 0,
    absentCount: 0,
    notRecordedCount: 0,
    missingCount: 0,
    anomalyCount: 0,
    anomaliesAssessable: true,
    coverage: null,
    maxShare: 0.1,
    allZero: false,
    allEqual: false,
    sampleSufficient: true,
    ...overrides,
  };
}

function distribution({
  state,
  meanPct,
  deviationPct,
  name = 'Evaluación',
  kind = 'ordinary',
  diagnostics: diagnosticsOverrides = {},
}: {
  state: DistributionState;
  meanPct: number | null;
  deviationPct: number | null;
  name?: string;
  kind?: EvaluationDistribution['kind'];
  diagnostics?: Partial<DistributionDiagnostics>;
}): EvaluationDistribution {
  return {
    id: name,
    position: 0,
    name,
    kind,
    role: 'instrument',
    weightPercent: null,
    maxScore: 100,
    maxScoreSource: 'fraction',
    maxConfidence: 'known',
    state,
    diagnostics: diagnostics(diagnosticsOverrides),
    bins10: null,
    meanPct,
    medianPct: meanPct,
    deviationPct,
  };
}

describe('mean chart data', () => {
  it('maps chartable states and preserves the contract row', () => {
    const valid = distribution({
      state: 'valid',
      meanPct: 70,
      deviationPct: 10,
      name: 'Práctica 1',
    });
    const exam = distribution({
      state: 'valid',
      meanPct: 65,
      deviationPct: 15,
      name: 'Examen',
      kind: 'exam',
    });
    const single = distribution({
      state: 'single_value',
      meanPct: 100,
      deviationPct: 0,
      name: 'Única',
    });
    const zero = distribution({
      state: 'all_zero',
      meanPct: 0,
      deviationPct: 0,
      name: 'Cero',
      diagnostics: { allZero: true, allEqual: true },
    });

    const data = buildMeanChartData([valid, exam, single, zero]);

    expect(data).toHaveLength(4);
    expect(data[0].mean).toBe(70);
    expect(data[0].sd).toBe(10);
    expect(data[0].errorRange).toEqual([10, 10]);
    expect(data[0].row).toBe(valid);
    expect(data[1].row).toBe(single);
    expect(data[2].row).toBe(zero);
    expect(data[2].errorRange).toEqual([0, 0]);
    expect(data[2].label).toContain('⚠');
    expect(data[3].row).toBe(exam);
  });

  it('deja los exámenes al final del gráfico', () => {
    const exam = distribution({
      state: 'valid',
      meanPct: 65,
      deviationPct: 5,
      name: 'Examen final',
      kind: 'exam',
    });
    const first = distribution({
      state: 'valid',
      meanPct: 80,
      deviationPct: 10,
      name: 'Práctica 1',
    });
    const second = distribution({
      state: 'valid',
      meanPct: 70,
      deviationPct: 8,
      name: 'Práctica 2',
    });

    const data = buildMeanChartData([exam, first, second]);

    expect(data.map((datum) => datum.row.name)).toEqual([
      'Práctica 1',
      'Práctica 2',
      'Examen final',
    ]);
  });

  it('recorta los errores al rango 0–100 por lado', () => {
    const high = distribution({
      state: 'valid',
      meanPct: 95,
      deviationPct: 10,
      name: 'Alta',
    });
    const low = distribution({
      state: 'valid',
      meanPct: 5,
      deviationPct: 10,
      name: 'Baja',
    });

    const [highDatum, lowDatum] = buildMeanChartData([high, low]);

    expect(highDatum.errorRange).toEqual([10, 5]);
    expect(lowDatum.errorRange).toEqual([5, 10]);
  });

  it('excluye estados sin media normalizada', () => {
    const maxUnknown = distribution({
      state: 'max_unknown',
      meanPct: null,
      deviationPct: null,
      name: 'Sin máximo',
      diagnostics: { maxShare: null },
    });
    const insufficient = distribution({
      state: 'insufficient',
      meanPct: 50,
      deviationPct: 5,
      name: 'Insuficiente',
      diagnostics: { validCount: 5 },
    });
    const noNumeric = distribution({
      state: 'no_numeric_data',
      meanPct: null,
      deviationPct: null,
      name: 'Sin notas',
      diagnostics: { numericCount: 0, validCount: 0 },
    });

    expect(isMeanChartable(maxUnknown)).toBe(false);
    expect(isMeanChartable(insufficient)).toBe(false);
    expect(isMeanChartable(noNumeric)).toBe(false);
    expect(buildMeanChartData([maxUnknown, insufficient, noNumeric])).toEqual([]);
  });

  it('marca los máximos inferidos como provisionales', () => {
    const inferred = distribution({
      state: 'valid',
      meanPct: 75,
      deviationPct: 8,
      name: 'Inferida',
    });

    const [datum] = buildMeanChartData([inferred], { provisional: true });

    expect(datum.label.startsWith('* ')).toBe(true);
  });

  it('conserva etiquetas únicas para nombres largos', () => {
    const first = distribution({
      state: 'valid',
      meanPct: 80,
      deviationPct: 5,
      name: 'Infraestructura de un servicio con contenedores',
    });
    const second = distribution({
      state: 'valid',
      meanPct: 70,
      deviationPct: 5,
      name: 'Infraestructura con máquinas virtuales',
    });

    const data = buildMeanChartData([first, second]);

    expect(data[0].label).not.toBe(data[1].label);
    expect(data[0].row.name).toContain('contenedores');
    expect(data[1].row.name).toContain('virtuales');
  });
});
