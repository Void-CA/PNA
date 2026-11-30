import { describe, expect, it } from 'vitest';

import { partialLabel, partialShortLabel } from './format';

describe('partial labels', () => {
  it('names the two partials of the current domain', () => {
    expect(partialLabel(1)).toBe('Primer parcial');
    expect(partialLabel(2)).toBe('Segundo parcial');
  });

  it('falls back to a neutral label for ordinals outside the domain', () => {
    expect(partialLabel(3)).toBe('Parcial 3');
    expect(partialShortLabel(3)).toBe('Parcial 3');
  });

  it('provides compact presentation labels', () => {
    expect(partialShortLabel(1)).toBe('1.er parcial');
    expect(partialShortLabel(2)).toBe('2.º parcial');
  });
});
