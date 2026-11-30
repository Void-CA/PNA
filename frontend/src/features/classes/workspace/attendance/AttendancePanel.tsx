import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Loader2,
  Plus,
  Trash2,
  UserX,
  Users,
  X,
} from 'lucide-react';

import { Alert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { StatCard } from '@/shared/components/StatCard';
import { fmtPercent } from '@/shared/lib/format';
import { attendanceSymbol } from '@/features/classes/lib/format';
import { ATTENDANCE_MIN_PCT } from '@/features/classes/lib/risk';
import { studentPath, studentsPath } from '@/features/classes/lib/paths';
import type { AttendanceAnalysis, AttendanceState } from '@/features/classes/domain/attendance';
import type { PartialInfo } from '@/features/classes/domain/class';
import type { CourseAnalysis } from '@/features/classes/domain/course';
import {
  bulkSetAttendance,
  createAttendanceSession,
  deleteAttendanceSession,
  getAttendanceSheet,
  setAttendance,
} from './api';
import type { AttendanceSheet } from './types';

interface AttendancePanelProps {
  classId: string;
  course: CourseAnalysis;
  partial: 1 | 2 | 'final';
  partials: PartialInfo[];
  editable: boolean;
  onChanged?: () => void;
}

interface UnifiedSession {
  id: number | null;
  label: string;
  date: string | null;
  position: number;
  held: boolean;
}

interface UnifiedStudent {
  enrollmentId: number | null;
  carnet: string;
  name: string;
  states: AttendanceState[];
  officialPct: number | null;
}

interface DatedSessionEntry {
  session: UnifiedSession;
  index: number;
  date: Date;
  dateKey: string;
  monthKey: string;
}

interface CalendarCell {
  day: number;
  key: string;
}

interface StudentStat extends UnifiedStudent {
  present: number;
  absent: number;
  justified: number;
  other: number;
  recorded: number;
  pct: number | null;
}

type SessionView = 'sessions' | 'matrix';
type SessionSelectorView = 'list' | 'calendar';
type StudentFilter = 'all' | 'absent' | 'unrecorded' | 'justified';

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
    () =>
      unified.sessions.map((_, index) => {
        let present = 0;
        let absent = 0;
        let justified = 0;
        let other = 0;
        let notRecorded = 0;
        for (const student of unified.students) {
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
      }),
    [unified],
  );

  const studentStats = useMemo<StudentStat[]>(
    () =>
      unified.students.map((student) => {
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
      }),
    [unified],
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
          <Card className="lg:col-span-1">
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle>Sesiones</CardTitle>
                  <p className="text-xs text-slate-500">
                    Elige una sesión para pasar lista o revisar ausentes.
                  </p>
                </div>
                <div className="inline-flex shrink-0 rounded-lg border border-slate-200 bg-white p-0.5">
                  <button
                    onClick={() => setSelectorView('calendar')}
                    className={
                      selectorView === 'calendar'
                        ? selectorActiveClass
                        : selectorInactiveClass
                    }
                  >
                    Calendario
                  </button>
                  <button
                    onClick={() => setSelectorView('list')}
                    className={
                      selectorView === 'list'
                        ? selectorActiveClass
                        : selectorInactiveClass
                    }
                  >
                    Lista
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {unified.sessions.length === 0 && (
                <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
                  Todavía no hay sesiones. Crea la primera arriba.
                </div>
              )}
              {unified.sessions.length > 0 &&
              selectorView === 'calendar' &&
              availableMonths.length > 0 ? (
                <SessionCalendar
                  monthKey={calendarMonthKey}
                  months={availableMonths}
                  cells={calendarCells}
                  sessionsByDate={sessionsByDate}
                  sessionStats={sessionStats}
                  selectedSessionIndex={selectedSessionIndex}
                  undated={undatedSessions}
                  onSelect={selectSession}
                  onMonthChange={setCalendarMonthKey}
                />
              ) : (
                <>
                  {selectorView === 'calendar' && unified.sessions.length > 0 && (
                    <Alert tone="warning" compact>
                      No hay fechas válidas para el calendario. Usa la vista Lista.
                    </Alert>
                  )}
                  {unified.sessions.map((session, index) => {
                    const stats = sessionStats[index];
                    const selected = index === selectedSessionIndex;
                    return (
                      <button
                        key={session.id ?? `${session.position}-${session.label}`}
                        onClick={() => selectSession(index)}
                        aria-pressed={selected}
                        className={`w-full rounded-xl border p-3 text-left transition-colors ${
                          selected
                            ? 'border-indigo-300 bg-indigo-50/70 ring-1 ring-inset ring-indigo-200'
                            : 'border-slate-200 bg-white hover:border-indigo-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-slate-800">
                              {session.label}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {session.date ?? 'Sin fecha'}
                            </div>
                          </div>
                          <Badge variant={session.held ? 'success' : 'secondary'}>
                            {session.held ? 'Realizada' : 'Pendiente'}
                          </Badge>
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[11px]">
                          <span className="font-mono text-slate-500">
                            <span className="text-emerald-700">{stats.present}</span> ·{' '}
                            <span className="text-rose-700">{stats.absent}</span> ·{' '}
                            <span className="text-amber-700">{stats.justified}</span>
                          </span>
                          <span
                            className={`font-bold ${
                              stats.pct !== null && stats.pct < ATTENDANCE_MIN_PCT
                                ? 'text-rose-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {fmtPercent(stats.pct, 0)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </>
              )}
            </CardContent>
          </Card>

          <div className="lg:col-span-2">
            {selectedSession ? (
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <CardTitle>{selectedSession.label}</CardTitle>
                      <p className="text-xs text-slate-500">
                        {selectedSession.date ?? 'Sin fecha'} ·{' '}
                        {selectedSession.held ? 'Sesión realizada' : 'Sesión pendiente'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          disabled={selectedSessionIndex <= 0}
                          onClick={() => selectSession(selectedSessionIndex - 1)}
                          title="Sesión anterior"
                        >
                          <ChevronLeft size={15} />
                        </Button>
                        <span className="text-[11px] font-semibold text-slate-400">
                          {selectedSessionIndex + 1} / {unified.sessions.length}
                        </span>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          disabled={selectedSessionIndex >= unified.sessions.length - 1}
                          onClick={() => selectSession(selectedSessionIndex + 1)}
                          title="Sesión siguiente"
                        >
                          <ChevronRight size={15} />
                        </Button>
                      </div>
                      {canEdit && selectedSession.id && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => removeSession(selectedSession)}
                          disabled={saving}
                          className="gap-1 text-rose-700 hover:text-rose-800"
                        >
                          <Trash2 size={13} /> Eliminar
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {selectedStats && (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <MiniStat
                        label="Presentes"
                        value={selectedStats.present}
                        tone="emerald"
                      />
                      <MiniStat
                        label="Ausentes"
                        value={selectedStats.absent}
                        tone="rose"
                      />
                      <MiniStat
                        label="Justificados"
                        value={selectedStats.justified}
                        tone="amber"
                      />
                      <MiniStat
                        label="Sin registrar"
                        value={selectedStats.notRecorded}
                        tone="slate"
                      />
                    </div>
                  )}

                  {canEdit && selectedSession.id && (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => bulk(selectedSession, 'present')}
                        disabled={saving}
                        className="gap-1 bg-emerald-600 hover:bg-emerald-500"
                      >
                        <Check size={13} /> Todos presentes
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => bulk(selectedSession, 'absent')}
                        disabled={saving}
                        className="gap-1 text-rose-700"
                      >
                        <X size={13} /> Todos ausentes
                      </Button>
                      {saving && (
                        <span className="flex items-center gap-1 text-xs text-slate-400">
                          <Loader2 size={12} className="animate-spin" /> Guardando
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1">
                      <FilterButton
                        active={studentFilter === 'absent'}
                        onClick={() => setStudentFilter('absent')}
                        label="Ausentes"
                        count={absentees.length}
                      />
                      <FilterButton
                        active={studentFilter === 'unrecorded'}
                        onClick={() => setStudentFilter('unrecorded')}
                        label="Sin registrar"
                        count={
                          selectedStudents.filter(
                            (student) =>
                              student.state === 'not_recorded' ||
                              student.state === undefined,
                          ).length
                        }
                      />
                      <FilterButton
                        active={studentFilter === 'justified'}
                        onClick={() => setStudentFilter('justified')}
                        label="Justificados"
                        count={
                          selectedStudents.filter(
                            (student) => student.state === 'justified',
                          ).length
                        }
                      />
                      <FilterButton
                        active={studentFilter === 'all'}
                        onClick={() => setStudentFilter('all')}
                        label="Todos"
                        count={selectedStudents.length}
                      />
                    </div>

                    <details className="relative">
                      <summary className="flex cursor-pointer list-none items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900">
                        Ausentes ({absentees.length}) <ChevronDown size={13} />
                      </summary>
                      <div className="absolute right-0 z-30 mt-1 max-h-64 w-72 overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                        {absentees.length === 0 ? (
                          <div className="px-3 py-2 text-xs text-slate-500">
                            No hay ausentes en esta sesión.
                          </div>
                        ) : (
                          absentees.map((student) => (
                            <div
                              key={student.carnet}
                              className="flex items-center justify-between gap-1 rounded-lg px-1 py-1 hover:bg-slate-50"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setStudentFilter('absent');
                                  setHighlight(student.carnet);
                                }}
                                className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-xs"
                              >
                                <span>
                                  <span className="font-semibold text-slate-800">
                                    {student.name}
                                  </span>
                                  <span className="block font-mono text-[10px] text-slate-400">
                                    {student.carnet}
                                  </span>
                                </span>
                                <span className="font-bold text-rose-700">✕</span>
                              </button>
                              <Link
                                to={studentPath(classId, student.carnet, {
                                  partial: ordinal,
                                })}
                                aria-label={`Abrir ficha de ${student.name}`}
                                className="rounded-md p-1 text-slate-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
                              >
                                <ArrowUpRight size={13} />
                              </Link>
                            </div>
                          ))
                        )}
                      </div>
                    </details>
                  </div>

                  <div className="max-h-[520px] overflow-auto rounded-xl border border-slate-200">
                    {visibleStudents.length === 0 ? (
                      <div className="px-4 py-10 text-center text-sm text-slate-500">
                        {studentFilter === 'absent' && absentees.length === 0 ? (
                          <div className="space-y-2">
                            <div className="font-semibold text-emerald-700">
                              Sin ausentes en esta sesión.
                            </div>
                            <button
                              onClick={() => setStudentFilter('all')}
                              className="text-xs font-semibold text-indigo-700 hover:underline"
                            >
                              Ver todos los estudiantes
                            </button>
                          </div>
                        ) : studentFilter === 'all' && selectedStudents.length === 0 ? (
                          'No hay estudiantes registrados.'
                        ) : (
                          <div className="space-y-2">
                            <div>No hay estudiantes en este filtro.</div>
                            <button
                              onClick={() => setStudentFilter('all')}
                              className="text-xs font-semibold text-indigo-700 hover:underline"
                            >
                              Ver todos los estudiantes
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {visibleStudents.map((student) => (
                          <div
                            key={student.carnet}
                            className={`flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between ${
                              highlight === student.carnet ? 'bg-amber-50' : 'bg-white'
                            }`}
                          >
                            <div className="min-w-0">
                              <Link
                                to={studentPath(classId, student.carnet, {
                                  partial: ordinal,
                                })}
                                className="block truncate text-sm font-semibold text-slate-800 transition-colors hover:text-indigo-700 hover:underline"
                              >
                                {student.name}
                              </Link>
                              <div className="font-mono text-[10px] text-slate-400">
                                {student.carnet} · {fmtPercent(student.pct, 0)} del parcial
                              </div>
                            </div>
                            {canEdit && selectedSession.id && student.enrollmentId ? (
                              <div className="flex shrink-0 items-center gap-1">
                                <StateButton
                                  active={student.state === 'present'}
                                  onClick={() => setStudentState(student, 'present')}
                                  disabled={saving}
                                  label="Presente"
                                  tone="emerald"
                                >
                                  ✓
                                </StateButton>
                                <StateButton
                                  active={student.state === 'absent'}
                                  onClick={() => setStudentState(student, 'absent')}
                                  disabled={saving}
                                  label="Ausente"
                                  tone="rose"
                                >
                                  ✕
                                </StateButton>
                                <StateButton
                                  active={student.state === 'justified'}
                                  onClick={() => setStudentState(student, 'justified')}
                                  disabled={saving}
                                  label="Justificado"
                                  tone="amber"
                                >
                                  J
                                </StateButton>
                                <StateButton
                                  active={
                                    student.state === 'not_recorded' ||
                                    student.state === undefined
                                  }
                                  onClick={() => setStudentState(student, 'not_recorded')}
                                  disabled={saving}
                                  label="Sin registrar"
                                  tone="slate"
                                >
                                  —
                                </StateButton>
                              </div>
                            ) : (
                              <Badge variant="secondary" className="shrink-0 font-mono">
                                {attendanceSymbol(student.state) || '—'}
                              </Badge>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-dashed">
                <CardContent className="py-16 text-center">
                  <Clock3 className="mx-auto text-slate-300" size={28} />
                  <h3 className="mt-3 text-base font-bold text-slate-800">
                    Selecciona una sesión
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Aquí podrás pasar lista y revisar los ausentes.
                  </p>
                </CardContent>
              </Card>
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

function SessionCalendar({
  monthKey,
  months,
  cells,
  sessionsByDate,
  sessionStats,
  selectedSessionIndex,
  undated,
  onSelect,
  onMonthChange,
}: {
  monthKey: string;
  months: string[];
  cells: (CalendarCell | null)[];
  sessionsByDate: Map<string, DatedSessionEntry>;
  sessionStats: { present: number; absent: number; justified: number; notRecorded: number }[];
  selectedSessionIndex: number;
  undated: { session: UnifiedSession; index: number }[];
  onSelect: (index: number) => void;
  onMonthChange: (month: string) => void;
}) {
  const monthIndex = months.indexOf(monthKey);
  if (!monthKey) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <button
          onClick={() => onMonthChange(months[monthIndex - 1])}
          disabled={monthIndex <= 0}
          title="Mes anterior"
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronLeft size={14} />
        </button>
        <div className="text-xs font-bold capitalize text-slate-700">
          {formatMonthLabel(monthKey)}
        </div>
        <button
          onClick={() => onMonthChange(months[monthIndex + 1])}
          disabled={monthIndex < 0 || monthIndex >= months.length - 1}
          title="Mes siguiente"
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronRight size={14} />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[9px] font-bold uppercase tracking-wider text-slate-400">
        {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((day) => (
          <div key={day}>{day}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell, index) => {
          if (!cell) return <div key={`empty-${index}`} />;
          const entry = sessionsByDate.get(cell.key);
          const stats = entry ? sessionStats[entry.index] : null;
          const selected = entry?.index === selectedSessionIndex;
          return (
            <button
              key={cell.key}
              disabled={!entry}
              onClick={() => entry && onSelect(entry.index)}
              title={
                entry
                  ? `${entry.session.label} · ${stats?.absent ?? 0} ausentes`
                  : undefined
              }
              className={`relative flex aspect-square flex-col items-center justify-center rounded-lg border text-[11px] transition-colors ${
                selected
                  ? 'border-indigo-400 bg-indigo-50 font-bold text-indigo-900 ring-1 ring-inset ring-indigo-200'
                  : entry
                    ? 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/60'
                    : 'border-transparent text-slate-300'
              }`}
            >
              <span>{cell.day}</span>
              {entry && (
                <span className="mt-0.5 flex items-center gap-0.5">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      entry.session.held ? 'bg-indigo-500' : 'bg-slate-300'
                    }`}
                  />
                  {stats && stats.absent > 0 && (
                    <span className="text-[8px] font-bold text-rose-600">
                      {stats.absent}
                    </span>
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[9px] text-slate-400">
        <span>● sesión</span>
        <span>n = ausentes</span>
      </div>

      {undated.length > 0 && (
        <div className="space-y-1.5 border-t border-slate-100 pt-2">
          <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
            Sin fecha
          </div>
          {undated.map(({ session, index }) => (
            <button
              key={session.id ?? `${session.position}-${session.label}`}
              onClick={() => onSelect(index)}
              className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                index === selectedSessionIndex
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-900'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span className="font-semibold">{session.label}</span>
              <Badge variant={session.held ? 'success' : 'secondary'}>
                {session.held ? 'Realizada' : 'Pendiente'}
              </Badge>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MatrixView({
  classId,
  partial,
  sessions,
  sessionStats,
  students,
  canEdit,
  saving,
  onCycle,
  onBulk,
  onRemoveSession,
}: {
  classId: string;
  partial: 1 | 2;
  sessions: UnifiedSession[];
  sessionStats: {
    present: number;
    absent: number;
    justified: number;
    notRecorded: number;
    pct: number | null;
  }[];
  students: StudentStat[];
  canEdit: boolean;
  saving: boolean;
  onCycle: (
    session: UnifiedSession,
    student: UnifiedStudent,
    index: number,
  ) => void;
  onBulk: (session: UnifiedSession, state: 'present' | 'absent') => void;
  onRemoveSession: (session: UnifiedSession) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Matriz de asistencia</CardTitle>
        <p className="text-xs text-slate-500">
          {canEdit
            ? 'Haz clic en una celda para cambiar: presente → ausente → justificado → sin registrar.'
            : 'Vista de solo lectura para el chequeo rápido.'}{' '}
          ✓ presente · ✕ ausente · J justificado · — sin registrar
        </p>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-auto max-h-[640px]">
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 z-20 bg-white shadow-sm">
              <tr>
                <th className="sticky left-0 z-30 bg-white text-left px-4 py-2 font-bold text-slate-600 min-w-[220px] border-b border-slate-200">
                  Estudiante
                </th>
                {sessions.map((session, index) => {
                  const stats = sessionStats[index];
                  return (
                    <th
                      key={session.id ?? `${session.position}-${session.label}`}
                      className="px-2 py-1.5 text-center font-semibold text-slate-500 border-b border-slate-200 min-w-[86px] align-top"
                    >
                      <div className="whitespace-nowrap text-slate-700">
                        {session.label}
                      </div>
                      <div className="text-[9px] text-slate-400 font-normal">
                        {session.date ?? '—'}
                      </div>
                      <div className="text-[9px] font-normal mt-0.5">
                        <span className="text-emerald-700">{stats.present}</span>
                        <span className="text-slate-300"> / </span>
                        <span className="text-rose-700">{stats.absent}</span>
                        <span className="text-slate-300"> / </span>
                        <span className="text-amber-700">{stats.justified}</span>
                      </div>
                      {canEdit && session.id && (
                        <div className="flex items-center justify-center gap-0.5 mt-1">
                          <IconButton
                            title="Marcar todos presentes"
                            onClick={() => onBulk(session, 'present')}
                          >
                            <Check size={11} />
                          </IconButton>
                          <IconButton
                            title="Marcar todos ausentes"
                            onClick={() => onBulk(session, 'absent')}
                          >
                            <X size={11} />
                          </IconButton>
                          <IconButton
                            title="Eliminar sesión"
                            onClick={() => onRemoveSession(session)}
                            danger
                          >
                            <Trash2 size={11} />
                          </IconButton>
                        </div>
                      )}
                    </th>
                  );
                })}
                <th className="px-3 py-2 text-right font-bold text-slate-600 border-b border-slate-200">
                  %
                </th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.carnet} className="hover:bg-slate-50/70">
                  <td className="sticky left-0 z-10 bg-white px-4 py-2 border-b border-slate-100">
                    <Link
                      to={studentPath(classId, student.carnet, { partial })}
                      className="block max-w-[200px] truncate font-semibold text-slate-800 transition-colors hover:text-indigo-700 hover:underline"
                    >
                      {student.name}
                    </Link>
                    <div className="text-[10px] text-slate-400 font-mono">
                      {student.carnet}
                    </div>
                  </td>
                  {sessions.map((session, index) => {
                    const state = student.states[index] ?? 'not_recorded';
                    const editableCell =
                      canEdit && !!session.id && !!student.enrollmentId && !saving;
                    return (
                      <td
                        key={session.id ?? `${session.position}-${session.label}`}
                        className="px-1 py-1 text-center border-b border-slate-100"
                      >
                        <button
                          disabled={!editableCell}
                          onClick={() => onCycle(session, student, index)}
                          title={
                            editableCell
                              ? 'Cambiar estado de asistencia'
                              : 'Solo lectura'
                          }
                          className={`h-7 w-7 rounded-md font-bold text-sm transition-colors ${
                            stateClass(state)
                          } ${editableCell ? 'hover:ring-2 hover:ring-indigo-300 cursor-pointer' : 'cursor-default'}`}
                        >
                          {attendanceSymbol(state) || '—'}
                        </button>
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-right font-mono font-bold border-b border-slate-100">
                    <span
                      className={
                        student.pct !== null && student.pct < ATTENDANCE_MIN_PCT
                          ? 'text-rose-700'
                          : 'text-emerald-700'
                      }
                    >
                      {fmtPercent(student.pct, 0)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function unify(
  analysis: AttendanceAnalysis | null,
  sheet: AttendanceSheet | null,
): { sessions: UnifiedSession[]; students: UnifiedStudent[] } {
  if (sheet) {
    const byCarnet = new Map(
      (analysis?.students ?? []).map((student) => [student.carnet, student]),
    );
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
        officialPct: byCarnet.get(student.carnet)?.official_pct ?? null,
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
      officialPct: student.official_pct,
    })),
  };
}

function nextState(state: AttendanceState | undefined): string {
  if (state === 'present') return 'absent';
  if (state === 'absent') return 'justified';
  if (state === 'justified') return 'not_recorded';
  return 'present';
}

function stateClass(state: AttendanceState): string {
  if (state === 'present') return 'bg-emerald-50 text-emerald-700';
  if (state === 'absent') return 'bg-rose-50 text-rose-700';
  if (state === 'justified') return 'bg-amber-50 text-amber-700';
  return 'bg-slate-50 text-slate-300';
}

const activeTabClass =
  'px-3 py-1.5 rounded-lg text-sm font-semibold bg-indigo-600 text-white';
const inactiveTabClass =
  'px-3 py-1.5 rounded-lg text-sm font-semibold bg-white border border-slate-200 text-slate-600';
const selectorActiveClass =
  'px-2 py-1 rounded-md text-[11px] font-semibold bg-slate-900 text-white';
const selectorInactiveClass =
  'px-2 py-1 rounded-md text-[11px] font-semibold text-slate-500 hover:text-slate-800';

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'emerald' | 'rose' | 'amber' | 'slate';
}) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-700',
    rose: 'bg-rose-50 text-rose-700',
    amber: 'bg-amber-50 text-amber-700',
    slate: 'bg-slate-50 text-slate-600',
  };
  return (
    <div className={`rounded-lg px-3 py-2 ${tones[tone]}`}>
      <div className="text-[9px] font-bold uppercase tracking-wider opacity-70">
        {label}
      </div>
      <div className="text-lg font-black">{value}</div>
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
        active
          ? 'bg-slate-900 text-white'
          : 'bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-800'
      }`}
    >
      {label} <span className="opacity-60">{count}</span>
    </button>
  );
}

function StateButton({
  active,
  onClick,
  disabled,
  label,
  tone,
  children,
}: {
  active: boolean;
  onClick: () => void;
  disabled: boolean;
  label: string;
  tone: 'emerald' | 'rose' | 'amber' | 'slate';
  children: ReactNode;
}) {
  const tones = {
    emerald: active
      ? 'bg-emerald-600 text-white border-emerald-600'
      : 'border-slate-200 text-emerald-700 hover:bg-emerald-50',
    rose: active
      ? 'bg-rose-600 text-white border-rose-600'
      : 'border-slate-200 text-rose-700 hover:bg-rose-50',
    amber: active
      ? 'bg-amber-500 text-white border-amber-500'
      : 'border-slate-200 text-amber-700 hover:bg-amber-50',
    slate: active
      ? 'bg-slate-700 text-white border-slate-700'
      : 'border-slate-200 text-slate-400 hover:bg-slate-50',
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`h-7 w-7 rounded-md border text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${tones[tone]}`}
    >
      {children}
    </button>
  );
}

function IconButton({
  title,
  onClick,
  children,
  danger = false,
}: {
  title: string;
  onClick: () => void;
  children: ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`h-5 w-5 rounded flex items-center justify-center ${
        danger
          ? 'text-rose-400 hover:bg-rose-50 hover:text-rose-600'
          : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
      }`}
    >
      {children}
    </button>
  );
}

function parseSessionDate(value: string | null | undefined): Date | null {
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

function dateKeyOf(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function monthKeyOf(date: Date): string {
  return dateKeyOf(date).slice(0, 7);
}

function buildCalendarCells(month: string): (CalendarCell | null)[] {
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

function formatMonthLabel(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  if (!year || !monthNumber) return month;
  return new Date(year, monthNumber - 1, 1).toLocaleDateString('es-NI', {
    month: 'long',
    year: 'numeric',
  });
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function sessionLabel(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed
    .toLocaleDateString('es-NI', { month: 'short', day: '2-digit' })
    .replace('.', '');
}
