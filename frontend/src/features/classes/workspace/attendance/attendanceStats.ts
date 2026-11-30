import type { AttendanceAnalysis, AttendanceState } from '@/features/classes/contracts/attendance';

import type { AttendanceSheet } from './contracts';

export interface UnifiedSession {
  id: number | null;
  label: string;
  date: string | null;
  position: number;
  held: boolean;
}

export interface UnifiedStudent {
  enrollmentId: number | null;
  carnet: string;
  name: string;
  states: AttendanceState[];
}

export interface DatedSessionEntry {
  session: UnifiedSession;
  index: number;
  date: Date;
  dateKey: string;
  monthKey: string;
}

export interface CalendarCell {
  day: number;
  key: string;
}

export interface SessionStat {
  present: number;
  absent: number;
  justified: number;
  other: number;
  notRecorded: number;
  recorded: number;
  pct: number | null;
}

export interface StudentStat extends UnifiedStudent {
  present: number;
  absent: number;
  justified: number;
  other: number;
  recorded: number;
  pct: number | null;
}

export type StudentFilter = 'all' | 'absent' | 'unrecorded' | 'justified';

export function unify(
  analysis: AttendanceAnalysis | null,
  sheet: AttendanceSheet | null,
): { sessions: UnifiedSession[]; students: UnifiedStudent[] } {
  if (sheet) {
    return {
      sessions: sheet.sessions.map((session) => ({
        id: session.id,
        label: session.label,
        date: session.date,
        position: session.position,
        held: session.held,
      })),
      students: sheet.students.map((student) => ({
        enrollmentId: student.enrollment_id,
        carnet: student.carnet,
        name: student.name,
        states: student.states,
      })),
    };
  }

  return {
    sessions: (analysis?.sessions ?? []).map((session, index) => ({
      id: null,
      label: session.label,
      date: session.date,
      position: index,
      held: session.held,
    })),
    students: (analysis?.students ?? []).map((student) => ({
      enrollmentId: null,
      carnet: student.carnet,
      name: student.name,
      states: student.states,
    })),
  };
}

export function computeSessionStats(
  sessions: UnifiedSession[],
  students: UnifiedStudent[],
): SessionStat[] {
  return sessions.map((_, index) => {
    let present = 0;
    let absent = 0;
    let justified = 0;
    let other = 0;
    let notRecorded = 0;
    for (const student of students) {
      const state = student.states[index];
      if (state === 'present') present += 1;
      else if (state === 'absent') absent += 1;
      else if (state === 'justified') justified += 1;
      else if (state === 'not_recorded' || state === undefined) notRecorded += 1;
      else other += 1;
    }
    const recorded = present + absent + justified + other;
    return {
      present,
      absent,
      justified,
      other,
      notRecorded,
      recorded,
      pct: recorded > 0 ? (present / recorded) * 100 : null,
    };
  });
}

export function computeStudentStats(students: UnifiedStudent[]): StudentStat[] {
  return students.map((student) => {
    let present = 0;
    let absent = 0;
    let justified = 0;
    let other = 0;
    for (const state of student.states) {
      if (state === 'present') present += 1;
      else if (state === 'absent') absent += 1;
      else if (state === 'justified') justified += 1;
      else if (state !== 'not_recorded' && state !== undefined) other += 1;
    }
    const recorded = present + absent + justified + other;
    return {
      ...student,
      present,
      absent,
      justified,
      other,
      recorded,
      pct: recorded > 0 ? (present / recorded) * 100 : null,
    };
  });
}

export function nextState(state: AttendanceState | undefined): string {
  if (state === 'present') return 'absent';
  if (state === 'absent') return 'justified';
  if (state === 'justified') return 'not_recorded';
  return 'present';
}

export function stateClass(state: AttendanceState): string {
  if (state === 'present') return 'bg-emerald-50 text-emerald-700';
  if (state === 'absent') return 'bg-rose-50 text-rose-700';
  if (state === 'justified') return 'bg-amber-50 text-amber-700';
  return 'bg-slate-50 text-slate-300';
}

export function parseSessionDate(value: string | null | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  if (Number.isNaN(parsed.getTime())) return null;
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

export function dateKeyOf(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function monthKeyOf(date: Date): string {
  return dateKeyOf(date).slice(0, 7);
}

export function buildCalendarCells(month: string): (CalendarCell | null)[] {
  if (!/^\d{4}-\d{2}$/.test(month)) return [];
  const [year, monthNumber] = month.split('-').map(Number);
  if (!year || !monthNumber) return [];

  const first = new Date(year, monthNumber - 1, 1);
  const offset = (first.getDay() + 6) % 7; // lunes primero
  const days = new Date(year, monthNumber, 0).getDate();
  const cells: (CalendarCell | null)[] = Array.from({ length: offset }, () => null);

  for (let day = 1; day <= days; day += 1) {
    cells.push({
      day,
      key: `${month}-${String(day).padStart(2, '0')}`,
    });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function formatMonthLabel(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  if (!year || !monthNumber) return month;
  return new Date(year, monthNumber - 1, 1).toLocaleDateString('es-NI', {
    month: 'long',
    year: 'numeric',
  });
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function sessionLabel(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed
    .toLocaleDateString('es-NI', { month: 'short', day: '2-digit' })
    .replace('.', '');
}
