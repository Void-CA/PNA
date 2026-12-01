import { describe, expect, it } from 'vitest';

import {
  academicRiskBasisForPhase,
  academicRiskForPhase,
  academicRiskFromFinal,
  academicRiskFromPercent,
  allowedAbsences,
  attendanceRightFromPct,
  courseOutcomeFromFinal,
  worstAttendanceRight,
} from './risk';

describe('risk policy', () => {
  it('uses the 70 / 60 / 50 bands', () => {
    expect(academicRiskFromPercent(70)).toBe('on_track');
    expect(academicRiskFromPercent(69.9)).toBe('attention');
    expect(academicRiskFromPercent(60)).toBe('attention');
    expect(academicRiskFromPercent(59.9)).toBe('at_risk');
    expect(academicRiskFromPercent(50)).toBe('at_risk');
    expect(academicRiskFromPercent(49.9)).toBe('high_risk');
    expect(academicRiskFromPercent(null)).toBe('no_data');
  });

  it('uses the final grade from P2 onward', () => {
    expect(academicRiskForPhase(1, 80, null)).toBe('on_track');
    expect(academicRiskForPhase(1, 40, 75)).toBe('high_risk');
    expect(academicRiskForPhase(2, 40, 75)).toBe('on_track');
    expect(academicRiskFromFinal(null)).toBe('no_data');
  });

  it('falls back to the second partial when the final grade is unavailable', () => {
    expect(academicRiskForPhase(2, 80, null)).toBe('on_track');
    expect(academicRiskForPhase(2, 40, null)).toBe('high_risk');
    expect(academicRiskForPhase(2, null, null)).toBe('no_data');
    expect(academicRiskForPhase('final', 80, null)).toBe('no_data');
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

  it('keeps the exam right at 80% attendance', () => {
    expect(attendanceRightFromPct(80)).toBe('preserved');
    expect(attendanceRightFromPct(79.9)).toBe('lost');
    expect(attendanceRightFromPct(undefined)).toBe('no_data');
    expect(worstAttendanceRight([90, 79])).toBe('lost');
    expect(worstAttendanceRight([null, null])).toBe('no_data');
  });

  it('derives the course outcome from the final grade', () => {
    expect(courseOutcomeFromFinal(70)).toBe('approved');
    expect(courseOutcomeFromFinal(69)).toBe('failed');
    expect(courseOutcomeFromFinal(null)).toBe('in_progress');
  });
});
