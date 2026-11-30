import { useEffect, useMemo, useState } from 'react';

import type { AttendanceState } from '@/features/classes/contracts/attendance';
import {
  buildCalendarCells,
  computeSessionStats,
  computeStudentStats,
  dateKeyOf,
  monthKeyOf,
  parseSessionDate,
  type DatedSessionEntry,
  type StudentFilter,
} from './attendanceStats';
import type { UnifiedSession, UnifiedStudent } from './attendanceStats';

export type SessionView = 'sessions' | 'matrix';
export type SessionSelectorView = 'list' | 'calendar';

export function useAttendanceView(
  unified: {
    sessions: UnifiedSession[];
    students: UnifiedStudent[];
  },
  ordinal: 1 | 2,
) {
  const [view, setView] = useState<SessionView>('sessions');
  const [selectorView, setSelectorView] =
    useState<SessionSelectorView>('calendar');
  const [calendarMonthKey, setCalendarMonthKey] = useState('');
  const [selectedSessionIndex, setSelectedSessionIndex] = useState(0);
  const [studentFilter, setStudentFilter] = useState<StudentFilter>('absent');
  const [highlight, setHighlight] = useState<string | null>(null);

  useEffect(() => {
    setSelectedSessionIndex(0);
    setStudentFilter('absent');
    setHighlight(null);
  }, [ordinal]);

  useEffect(() => {
    if (unified.sessions.length === 0) {
      if (selectedSessionIndex !== 0) setSelectedSessionIndex(0);
      return;
    }
    if (selectedSessionIndex >= unified.sessions.length) {
      setSelectedSessionIndex(unified.sessions.length - 1);
    }
  }, [unified.sessions.length, selectedSessionIndex]);

  const sessionStats = useMemo(
    () => computeSessionStats(unified.sessions, unified.students),
    [unified],
  );

  const studentStats = useMemo(
    () => computeStudentStats(unified.students),
    [unified.students],
  );

  const totalPresent = studentStats.reduce((sum, student) => sum + student.present, 0);
  const totalRecorded = studentStats.reduce(
    (sum, student) => sum + student.recorded,
    0,
  );
  const overallPct = totalRecorded > 0 ? (totalPresent / totalRecorded) * 100 : null;
  const heldSessions = unified.sessions.filter((_, index) =>
    unified.students.some((student) => {
      const state = student.states[index];
      return state !== undefined && state !== 'not_recorded';
    }),
  ).length;

  const selectedSession = unified.sessions[selectedSessionIndex] ?? null;
  const selectedStats = sessionStats[selectedSessionIndex] ?? null;
  const selectedStudents = useMemo(
    () =>
      studentStats.map((student) => ({
        ...student,
        state:
          student.states[selectedSessionIndex] ??
          ('not_recorded' as AttendanceState),
      })),
    [studentStats, selectedSessionIndex],
  );
  const absentees = selectedStudents.filter((student) => student.state === 'absent');
  const visibleStudents = selectedStudents.filter((student) => {
    if (studentFilter === 'all') return true;
    if (studentFilter === 'absent') return student.state === 'absent';
    if (studentFilter === 'justified') return student.state === 'justified';
    return student.state === 'not_recorded' || student.state === undefined;
  });

  const datedSessions = useMemo<DatedSessionEntry[]>(
    () =>
      unified.sessions.flatMap((session, index) => {
        const date = parseSessionDate(session.date);
        if (!date) return [];
        return [
          {
            session,
            index,
            date,
            dateKey: dateKeyOf(date),
            monthKey: monthKeyOf(date),
          },
        ];
      }),
    [unified.sessions],
  );
  const availableMonths = useMemo(
    () => Array.from(new Set(datedSessions.map((entry) => entry.monthKey))).sort(),
    [datedSessions],
  );
  const undatedSessions = useMemo(
    () =>
      unified.sessions
        .map((session, index) => ({ session, index }))
        .filter(({ session }) => !parseSessionDate(session.date)),
    [unified.sessions],
  );
  const sessionsByDate = useMemo(() => {
    const map = new Map<string, DatedSessionEntry>();
    for (const entry of datedSessions) {
      if (!map.has(entry.dateKey)) map.set(entry.dateKey, entry);
    }
    return map;
  }, [datedSessions]);
  const calendarCells = useMemo(
    () => buildCalendarCells(calendarMonthKey),
    [calendarMonthKey],
  );

  useEffect(() => {
    if (availableMonths.length === 0) {
      if (calendarMonthKey) setCalendarMonthKey('');
      return;
    }
    if (!availableMonths.includes(calendarMonthKey)) {
      setCalendarMonthKey(availableMonths[0]);
    }
  }, [availableMonths, calendarMonthKey]);

  const selectSession = (index: number) => {
    if (index < 0 || index >= unified.sessions.length) return;
    setSelectedSessionIndex(index);
    setHighlight(null);
    const date = parseSessionDate(unified.sessions[index].date);
    if (date) setCalendarMonthKey(monthKeyOf(date));
  };

  return {
    view,
    setView,
    selectorView,
    setSelectorView,
    calendarMonthKey,
    setCalendarMonthKey,
    selectedSessionIndex,
    setSelectedSessionIndex,
    studentFilter,
    setStudentFilter,
    highlight,
    setHighlight,
    sessionStats,
    studentStats,
    overallPct,
    heldSessions,
    selectedSession,
    selectedStats,
    selectedStudents,
    absentees,
    visibleStudents,
    datedSessions,
    availableMonths,
    undatedSessions,
    sessionsByDate,
    calendarCells,
    selectSession,
  };
}
