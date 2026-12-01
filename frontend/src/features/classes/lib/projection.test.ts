import { describe, expect, it } from 'vitest';

import type { StudentProjection } from '../contracts/analytics';
import {
  PROJECTION_LABELS,
  isProjectionAttention,
  projectionCounts,
  projectionNeedLabel,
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
    status: 'conditional',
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
    ]);

    expect(counts).toMatchObject({
      conditional: 1,
      impossible: 2,
      feasible: 1,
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
  });

  it('marks only conditional and impossible as attention states', () => {
    expect(isProjectionAttention('conditional')).toBe(true);
    expect(isProjectionAttention('impossible')).toBe(true);
    expect(isProjectionAttention('feasible')).toBe(false);
    expect(isProjectionAttention('unknown')).toBe(false);
    expect(PROJECTION_LABELS.conditional).toBe('Condicional');
  });
});
