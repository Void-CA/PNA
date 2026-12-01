import { describe, expect, it } from 'vitest';

import type { StudentProjection } from '@/features/classes/contracts/analytics';
import type { CourseStudentSummary } from '@/features/classes/contracts/course';
import { buildStudentSituation } from './studentSituation';

function student(
  patch: Partial<CourseStudentSummary> = {},
): CourseStudentSummary {
  return {
    carnet: '1',
    name: 'Estudiante',
    program: null,
    np1: 88,
    np2: 29,
    final_grade: 59,
    final_is_definitive: false,
    passed: false,
    points_needed_in_p2: 51,
    mathematically_possible: true,
    status: 'Warning',
    risk: 'attention',
    attendance_right: 'no_data',
    official_final: null,
    computed_final: null,
    final_source: 'missing',
    final_discrepancy: null,
    attendance_pct: null,
    ...patch,
  };
}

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

describe('buildStudentSituation', () => {
  it('shows the remaining points instead of the raw needed score', () => {
    const situation = buildStudentSituation(student(), projection());

    expect(situation.headline).toBe('Necesita 22 de 45 pts');
    expect(situation.detail).toContain('49%');
    expect(situation.detail).toContain('máximo 74');
    expect(situation.lost).toBe(26);
    expect(situation.pending).toBe(45);
    expect(situation.maxAchievable).toBe(74);
  });

  it('marks an unreachable threshold as impossible', () => {
    const situation = buildStudentSituation(
      student({ np1: 40 }),
      projection({ np1: 40, need_total: 99, need_remaining: 70, remaining_max: 45 }),
    );

    expect(situation.headline).toBe('No alcanza');
    expect(situation.tone).toBe('impossible');
  });

  it('uses the plain second-partial target when there is no projection', () => {
    const situation = buildStudentSituation(student({ np2: null }), null);

    expect(situation.headline).toBe('Necesita 51 de 100 pts');
    expect(situation.pending).toBe(100);
  });

  it('shows the definitive result when both partials are closed', () => {
    const situation = buildStudentSituation(
      student({
        final_grade: 70,
        final_is_definitive: true,
        passed: true,
      }),
      projection({ status: 'definitive' }),
    );

    expect(situation.headline).toBe('70');
    expect(situation.tone).toBe('approved');
  });

  it('names the missing first partial when only the second one has grades', () => {
    const situation = buildStudentSituation(
      student({
        np1: null,
        np2: 65,
        final_grade: null,
        final_is_definitive: false,
      }),
      null,
    );

    expect(situation.kind).toBe('pending');
    expect(situation.title).toBe('Falta el primer parcial');
    expect(situation.detail).toContain('65');
  });

  it('shows a provisional final when both partials have grades but no projection', () => {
    const situation = buildStudentSituation(
      student({
        np1: 80,
        np2: 70,
        final_grade: 75,
        final_is_definitive: false,
      }),
      null,
    );

    expect(situation.kind).toBe('pending');
    expect(situation.title).toBe('Cierre provisional');
    expect(situation.headline).toBe('75');
  });
});
