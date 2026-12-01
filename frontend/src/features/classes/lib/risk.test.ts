import { describe, expect, it } from 'vitest';

import {
  academicRiskBasisForPhase,
  allowedAbsences,
  courseOutcomeFromFinal,
} from './risk';

describe('risk presentation helpers', () => {
  it('identifies which basis produced the risk', () => {
    expect(academicRiskBasisForPhase(1, null)).toBe('partial');
    expect(academicRiskBasisForPhase(2, null)).toBe('partial');
    expect(academicRiskBasisForPhase(2, 75)).toBe('final');
    expect(academicRiskBasisForPhase('final', null)).toBeNull();
  });

  it('computes how many more absences are allowed', () => {
    expect(allowedAbsences(8, 2, 0, 0)).toEqual({
      allowed: 2,
      remaining: 0,
      current: 2,
    });
    expect(allowedAbsences(9, 1, 0, 0)).toEqual({
      allowed: 2,
      remaining: 1,
      current: 1,
    });
  });

  it('derives the course outcome from the final grade', () => {
    expect(courseOutcomeFromFinal(70)).toBe('approved');
    expect(courseOutcomeFromFinal(69)).toBe('failed');
    expect(courseOutcomeFromFinal(null)).toBe('in_progress');
  });
});
