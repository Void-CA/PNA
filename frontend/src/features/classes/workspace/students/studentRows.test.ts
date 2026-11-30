import { describe, expect, it } from 'vitest';

import { ariaSortFor, type StudentSort } from './studentRows';

describe('student table sorting state', () => {
  it('marks the active column as ascending', () => {
    const sort: StudentSort = { key: 'final', direction: 'asc' };
    expect(ariaSortFor(sort, 'final')).toBe('ascending');
  });

  it('marks the active column as descending', () => {
    const sort: StudentSort = { key: 'final', direction: 'desc' };
    expect(ariaSortFor(sort, 'final')).toBe('descending');
  });

  it('marks unrelated columns without sort', () => {
    const sort: StudentSort = { key: 'final', direction: 'desc' };
    expect(ariaSortFor(sort, 'name')).toBe('none');
    expect(ariaSortFor(sort, 'np1')).toBe('none');
    expect(ariaSortFor(sort, 'attendance')).toBe('none');
  });
});
