import { describe, expect, it } from 'vitest';

import { buildDistribution } from './evaluationData';

describe('evaluation detail distribution', () => {
  it('uses ten canonical bins including 100 in the last bin', () => {
    const distribution = buildDistribution([
      0,
      9.999,
      10,
      50,
      89.999,
      90,
      100,
    ]);

    expect(distribution).toHaveLength(10);
    expect(distribution.map((entry) => entry.label)).toEqual([
      '0-10%',
      '10-20%',
      '20-30%',
      '30-40%',
      '40-50%',
      '50-60%',
      '60-70%',
      '70-80%',
      '80-90%',
      '90-100%',
    ]);
    expect(distribution[0].count).toBe(2);
    expect(distribution[1].count).toBe(1);
    expect(distribution[5].count).toBe(1);
    expect(distribution[8].count).toBe(1);
    expect(distribution[9].count).toBe(2);
    expect(
      distribution.reduce((total, entry) => total + entry.count, 0),
    ).toBe(7);
  });
});
