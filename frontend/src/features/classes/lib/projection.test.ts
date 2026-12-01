import { describe, expect, it } from 'vitest';

import type { StudentProjection } from '../contracts/analytics';
import {
  PROJECTION_LABELS,
  fmtProjectionPoints,
  isProjectionAttention,
  projectionCounts,
  projectionNeedLabel,
  projectionNeedShortLabel,
  projectionRateShortLabel,
} from './projection';

function projection(
  patch: Partial<StudentProjection> = {},
): StudentProjection {
  return {
    carnet: '1',
    name: 'Estudiante',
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

describe('projection ui helpers', () => {
  it('counts students by projection status', () => {
    const counts = projectionCounts([
      projection(),
      projection({ carnet: '2', status: 'impossible' }),
      projection({ carnet: '3', status: 'impossible' }),
      projection({ carnet: '4', status: 'feasible' }),
      projection({ carnet: '5', status: 'assured' }),
      projection({ carnet: '6', status: 'risky' }),
    ]);

    expect(counts).toMatchObject({
      assured: 1,
      feasible: 2,
      conditional: 0,
      risky: 1,
      impossible: 2,
      unknown: 0,
    });
  });

  it('describes the need in terms of remaining points', () => {
    expect(projectionNeedLabel(projection())).toBe(
      'Necesita 22 de 45 (49%)',
    );
    expect(
      projectionNeedLabel(
        projection({ need_remaining: 70, remaining_max: 45 }),
      ),
    ).toBe('No alcanza: necesita 70 y quedan 45');
    expect(
      projectionNeedLabel(projection({ need_remaining: 0 })),
    ).toBe('Mínimo asegurado');
    expect(
      projectionNeedLabel(
        projection({
          need_remaining: 0.5,
          remaining_max: 10,
          required_rate_low: 0.05,
        }),
      ),
    ).toBe('Necesita 0.5 de 10 (5%)');
    expect(fmtProjectionPoints(0.25)).toBe('0.25');
    expect(fmtProjectionPoints(22)).toBe('22');
  });

  it('produces compact labels for exports', () => {
    expect(projectionNeedShortLabel(projection())).toBe('22 / 45');
    expect(projectionRateShortLabel(projection())).toBe('49%');
    expect(
      projectionNeedShortLabel(projection({ need_remaining: 0 })),
    ).toBe('Asegurado');
    expect(
      projectionNeedShortLabel(
        projection({ need_remaining: 50, remaining_max: 45 }),
      ),
    ).toBe('No alcanza');
  });

  it('marks risky, conditional and impossible as attention states', () => {
    expect(isProjectionAttention('risky')).toBe(true);
    expect(isProjectionAttention('conditional')).toBe(true);
    expect(isProjectionAttention('impossible')).toBe(true);
    expect(isProjectionAttention('assured')).toBe(false);
    expect(isProjectionAttention('feasible')).toBe(false);
    expect(isProjectionAttention('unknown')).toBe(false);
    expect(PROJECTION_LABELS.risky).toBe('Riesgoso');
    expect(PROJECTION_LABELS.assured).toBe('Asegurado');
    expect(PROJECTION_LABELS.conditional).toBe('Condicional');
  });
});
