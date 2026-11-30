import { describe, expect, it } from 'vitest';

import type { AttendanceAnalysis } from '@/features/classes/contracts/attendance';

import {
  computeSessionStats,
  computeStudentStats,
  nextState,
  unify,
  type UnifiedStudent,
} from './attendanceStats';
import type { AttendanceSheet } from './contracts';

const students: UnifiedStudent[] = [
  {
    enrollmentId: 1,
    carnet: 'A1',
    name: 'Ana',
    states: ['present', 'present', 'absent', 'justified', 'not_recorded'],
  },
  {
    enrollmentId: 2,
    carnet: 'B2',
    name: 'Beto',
    states: ['absent', 'present', 'present', 'not_recorded', 'not_recorded'],
  },
];

describe('attendanceStats', () => {
  it('counts student states and excludes not_recorded from the percentage', () => {
    const [ana, beto] = computeStudentStats(students);

    expect(ana).toMatchObject({
      present: 2,
      absent: 1,
      justified: 1,
      other: 0,
      recorded: 4,
    });
    expect(ana.pct).toBe(50);
    expect(beto.recorded).toBe(3);
    expect(beto.pct).toBeCloseTo((2 / 3) * 100);
  });

  it('counts each session across students', () => {
    const stats = computeSessionStats(
      students[0].states.map((_, index) => ({
        id: index + 1,
        label: `S${index + 1}`,
        date: null,
        position: index,
        held: true,
      })),
      students,
    );

    expect(stats[0]).toMatchObject({ present: 1, absent: 1, notRecorded: 0 });
    expect(stats[3]).toMatchObject({ justified: 1, notRecorded: 1 });
    expect(stats[4]).toMatchObject({ notRecorded: 2, pct: null });
  });

  it('unifies the editable sheet with the server analysis', () => {
    const sheet = {
      partial_id: 7,
      ordinal: 2,
      metadata: {
        period: 'IIIC-2026',
        course_code: 'EST',
        course_name: null,
        group_label: 'A',
        year_label: null,
        program_label: null,
        description_lines: [],
      },
      sessions: [
        { id: 10, date: '2026-09-08', label: 'Sep 08', position: 0, held: true },
      ],
      students: [
        {
          enrollment_id: 1,
          carnet: 'A1',
          name: 'Ana',
          states: ['present' as const],
        },
      ],
    } satisfies AttendanceSheet;

    const analysis = {
      students: [{ carnet: 'A1', official_pct: 75 }],
      sessions: [],
    } as unknown as AttendanceAnalysis;

    const result = unify(analysis, sheet);

    expect(result.sessions[0].id).toBe(10);
    expect(result.students[0].carnet).toBe('A1');
  });

  it('cycles through the four attendance states', () => {
    expect(nextState('present')).toBe('absent');
    expect(nextState('absent')).toBe('justified');
    expect(nextState('justified')).toBe('not_recorded');
    expect(nextState('not_recorded')).toBe('present');
    expect(nextState(undefined)).toBe('present');
  });
});
