import { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Loader2,
  Plus,
  UserX,
  Users,
} from 'lucide-react';

import { Alert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { StatCard } from '@/shared/components/StatCard';
import { fmtPercent } from '@/shared/lib/format';
import { ATTENDANCE_MIN_PCT } from '@/features/classes/lib/risk';
import { studentsPath } from '@/features/classes/lib/paths';
import type { AttendanceState } from '@/features/classes/contracts/attendance';
import type { PartialInfo } from '@/features/classes/contracts/class';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import {
  bulkSetAttendance,
  createAttendanceSession,
  deleteAttendanceSession,
  getAttendanceSheet,
  setAttendance,
} from './api';
import {
  buildCalendarCells,
  computeSessionStats,
  computeStudentStats,
  dateKeyOf,
  monthKeyOf,
  nextState,
  parseSessionDate,
  sessionLabel,
  todayIso,
  unify,
  type DatedSessionEntry,
  type StudentFilter,
  type UnifiedSession,
  type UnifiedStudent,
} from './attendanceStats';
import { activeTabClass, inactiveTabClass } from './AttendanceUi';
import { MatrixView } from './MatrixView';
import { SessionListCard } from './SessionListCard';
import { EmptySessionCard, SessionRosterCard } from './SessionRosterCard';
import type { AttendanceSheet } from './contracts';

interface AttendancePanelProps {
  classId: string;
  course: CourseAnalysis;
  partial: 1 | 2 | 'final';
  partials: PartialInfo[];
  editable: boolean;
  onChanged?: () => void;
}

type SessionView = 'sessions' | 'matrix';
type SessionSelectorView = 'list' | 'calendar';

export function AttendancePanel({
  classId,
  course,
  partial,
  partials,
  editable,
  onChanged,
}: AttendancePanelProps) {
  const firstAvailable: 1 | 2 =
    partial === 2
      ? 2
      : partial === 1
        ? 1
        : course.attendance1
          ? 1
          : 2;
  const [viewOrdinal, setViewOrdinal] = useState<1 | 2>(firstAvailable);
  const [view, setView] = useState<SessionView>('sessions');
  const [selectorView, setSelectorView] = useState<SessionSelectorView>('calendar');
  const [calendarMonthKey, setCalendarMonthKey] = useState('');
  const [selectedSessionIndex, setSelectedSessionIndex] = useState(0);
  const [studentFilter, setStudentFilter] = useState<StudentFilter>('absent');
  const [highlight, setHighlight] = useState<string | null>(null);
  const [sheet, setSheet] = useState<AttendanceSheet | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newDate, setNewDate] = useState(todayIso());

  useEffect(() => {
    if (partial !== 'final') {
      setViewOrdinal(partial);
    }
  }, [partial]);

  const ordinal: 1 | 2 = partial === 'final' ? viewOrdinal : partial;
  const analysis = ordinal === 1 ? course.attendance1 : course.attendance2;
  const partialId = partials.find((item) => item.ordinal === ordinal)?.id ?? null;
  const canEdit = editable && partialId !== null;

  useEffect(() => {
    let cancelled = false;

    if (!canEdit || !partialId) {
      setSheet(null);
      return;
    }

    setLoading(true);
    setSheet(null);
    setError(null);
    getAttendanceSheet(partialId)
      .then((result) => {
        if (!cancelled) setSheet(result);
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(
            caught instanceof Error
              ? caught.message
              : 'No se pudo cargar la hoja de asistencia',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [partialId, canEdit]);

  const unified = useMemo(() => unify(analysis, sheet), [analysis, sheet]);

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
  const totalRecorded = studentStats.reduce((sum, student) => sum + student.recorded, 0);
  const overallPct = totalRecorded > 0 ? (totalPresent / totalRecorded) * 100 : null;
  const heldSessions = unified.sessions.filter((_, index) =>
    unified.students.some((student) => {
      const state = student.states[index];
      return state !== undefined && state !== 'not_recorded';
    }),
  ).length;
  const withoutRight = studentStats.filter(
    (student) => student.pct !== null && student.pct < ATTENDANCE_MIN_PCT,
  ).length;

  const selectedSession = unified.sessions[selectedSessionIndex] ?? null;
  const selectedStats = sessionStats[selectedSessionIndex] ?? null;
  const selectedStudents = useMemo(
    () =>
      studentStats.map((student) => ({
        ...student,
        state: student.states[selectedSessionIndex] ?? ('not_recorded' as AttendanceState),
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

  const applySheet = (result: AttendanceSheet) => {
    setSheet(result);
    setError(null);
  };

  const run = async (action: () => Promise<AttendanceSheet>, refresh = true) => {
    if (!partialId) return;
    setSaving(true);
    setError(null);
    try {
      const result = await action();
      applySheet(result);
      if (refresh) onChanged?.();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };

  const cycle = async (
    session: UnifiedSession,
    student: UnifiedStudent,
    index: number,
  ) => {
    if (!canEdit || !partialId || !session.id || !student.enrollmentId) return;
    const next = nextState(student.states[index]);
    await run(() =>
      setAttendance(partialId, session.id!, student.enrollmentId!, next),
    );
  };

  const setStudentState = async (
    student: UnifiedStudent & { state: AttendanceState },
    state: 'present' | 'absent' | 'justified' | 'not_recorded',
  ) => {
    if (!canEdit || !partialId || !selectedSession?.id || !student.enrollmentId) return;
    await run(() =>
      setAttendance(
        partialId,
        selectedSession.id!,
        student.enrollmentId!,
        state,
      ),
    );
  };

  const bulk = async (session: UnifiedSession, state: 'present' | 'absent') => {
    if (!canEdit || !partialId || !session.id) return;
    await run(() => bulkSetAttendance(partialId, session.id!, state));
  };

  const addSession = async () => {
    if (!canEdit || !partialId || !newDate) return;
    await run(
      () =>
        createAttendanceSession(
          partialId,
          newDate,
          sessionLabel(newDate),
        ),
    );
  };

  const removeSession = async (session: UnifiedSession) => {
    if (!canEdit || !session.id) return;
    if (!window.confirm(`¿Eliminar la sesión ${session.label}?`)) return;
    await run(() => deleteAttendanceSession(session.id!));
  };

  if (!course.attendance1 && !course.attendance2 && !sheet) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-16 text-center">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
            <CalendarCheck size={26} />
          </div>
          <h3 className="text-lg font-bold text-slate-800 mt-4">
            Parcial sin asistencia
          </h3>
          <p className="text-sm text-slate-500 mt-1">
            Importa el archivo de asistencia de este parcial para ver las sesiones.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900">Asistencia</h2>
          <p className="text-sm text-slate-500">
            {unified.sessions.length} sesiones · {heldSessions} realizadas ·{' '}
            {unified.students.length} estudiantes · mínimo{' '}
            {ATTENDANCE_MIN_PCT}% por parcial
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {partial === 'final' && (
            <div className="flex gap-1.5">
              <button
                onClick={() => setViewOrdinal(1)}
                className={ordinal === 1 ? activeTabClass : inactiveTabClass}
              >
                Parcial 1
              </button>
              <button
                onClick={() => setViewOrdinal(2)}
                className={ordinal === 2 ? activeTabClass : inactiveTabClass}
              >
                Parcial 2
              </button>
            </div>
          )}
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            <button
              onClick={() => setView('sessions')}
              aria-pressed={view === 'sessions'}
              className={view === 'sessions' ? activeTabClass : inactiveTabClass}
            >
              Sesiones
            </button>
            <button
              onClick={() => setView('matrix')}
              aria-pressed={view === 'matrix'}
              className={view === 'matrix' ? activeTabClass : inactiveTabClass}
            >
              Matriz
            </button>
          </div>
          {canEdit && (
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5">
              <input
                type="date"
                value={newDate}
                onChange={(event) => setNewDate(event.target.value)}
                className="h-8 rounded-lg border border-slate-200 px-2 text-xs text-slate-700"
              />
              <Button size="sm" onClick={addSession} disabled={saving} className="gap-1">
                {saving ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Plus size={13} />
                )}
                Sesión
              </Button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <Alert tone="error">{error}</Alert>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          icon={CheckCircle2}
          label="Asistencia general"
          value={fmtPercent(overallPct, 1)}
          hint={`mínimo ${ATTENDANCE_MIN_PCT}%`}
          tone="emerald"
        />
        <StatCard
          icon={CalendarCheck}
          label="Sesiones realizadas"
          value={String(heldSessions)}
          hint={`de ${unified.sessions.length}`}
          tone="indigo"
        />
        <StatCard
          icon={Users}
          label="Estudiantes"
          value={String(unified.students.length)}
          tone="blue"
          to={studentsPath(classId, { partial: ordinal })}
        />
        <StatCard
          icon={UserX}
          label={`Sin derecho (<${ATTENDANCE_MIN_PCT}%)`}
          value={String(withoutRight)}
          hint="por parcial"
          tone={withoutRight > 0 ? 'amber' : 'emerald'}
          to={studentsPath(classId, {
            partial: ordinal,
            attendance: 'lost',
          })}
        />
      </div>

      {loading && (
        <div className="text-xs text-slate-500 flex items-center gap-2">
          <Loader2 size={13} className="animate-spin" /> Cargando hoja editable...
        </div>
      )}

      {!analysis && !sheet ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <CalendarCheck size={22} />
            </div>
            <h3 className="text-base font-bold text-slate-800 mt-3">
              Parcial {ordinal} sin asistencia
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              Importa la asistencia de este parcial para ver sus sesiones.
            </p>
          </CardContent>
        </Card>
      ) : view === 'matrix' ? (
        <MatrixView
          classId={classId}
          partial={ordinal}
          sessions={unified.sessions}
          sessionStats={sessionStats}
          students={studentStats}
          canEdit={canEdit}
          saving={saving}
          onCycle={cycle}
          onBulk={bulk}
          onRemoveSession={removeSession}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          <SessionListCard
            sessions={unified.sessions}
            sessionStats={sessionStats}
            selectedSessionIndex={selectedSessionIndex}
            selectorView={selectorView}
            onSelectorViewChange={setSelectorView}
            monthKey={calendarMonthKey}
            months={availableMonths}
            cells={calendarCells}
            sessionsByDate={sessionsByDate}
            undated={undatedSessions}
            onSelect={selectSession}
            onMonthChange={setCalendarMonthKey}
          />

          <div className="lg:col-span-2">
            {selectedSession ? (
              <SessionRosterCard
                classId={classId}
                partial={ordinal}
                selectedSession={selectedSession}
                sessionsCount={unified.sessions.length}
                selectedSessionIndex={selectedSessionIndex}
                selectedStats={selectedStats}
                canEdit={canEdit}
                saving={saving}
                absentees={absentees}
                selectedStudents={selectedStudents}
                visibleStudents={visibleStudents}
                studentFilter={studentFilter}
                highlight={highlight}
                onSelectSession={selectSession}
                onRemoveSession={removeSession}
                onBulk={bulk}
                onSetState={setStudentState}
                onFilterChange={setStudentFilter}
                onHighlight={setHighlight}
              />
            ) : (
              <EmptySessionCard />
            )}
          </div>
        </div>
      )}

      <div className="text-xs text-slate-400">
        Nota: el derecho a examen se conserva con {ATTENDANCE_MIN_PCT}% o más de
        asistencia en cada parcial. El cálculo usa presentes sobre sesiones
        registradas; la justificación no suma como presente.
      </div>
    </div>
  );
}
