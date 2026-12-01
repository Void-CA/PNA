import { describe, expect, it } from 'vitest';

import type { AttendanceAnalysis } from '@/features/classes/contracts/attendance';

import {
  computeSessionStats,
  computeStudentStats,
  unify,
  type UnifiedStudent,
} from './attendanceStats';

const students: UnifiedStudent[] = [
  {
    carnet: 'A1',
    name: 'Ana',
    right: 'preserved',
    states: ['present', 'present', 'absent', 'justified', 'not_recorded'],
  },
  {
    carnet: 'B2',
    name: 'Beto',
    right: 'lost',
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

  it('unifies the imported analysis', () => {
    const analysis = {
      sessions: [
        { date: '2026-09-08', label: 'Sep 08', position: 0, held: true },
      ],
      students: [
        {
          carnet: 'A1',
          name: 'Ana',
          states: ['present' as const],
        },
      ],
    } as unknown as AttendanceAnalysis;

    const result = unify(analysis);

    expect(result.sessions[0]).toMatchObject({
      label: 'Sep 08',
      date: '2026-09-08',
    });
    expect(result.students[0].carnet).toBe('A1');
  });
});
