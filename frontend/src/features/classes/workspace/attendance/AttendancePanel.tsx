import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  Check,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { fmtPercent } from '@/shared/lib/format';
import { attendanceSymbol } from '@/features/classes/lib/format';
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

export function AttendancePanel({
  course,
  partial,
  partials,
  editable,
  onChanged,
}: AttendancePanelProps) {
  const [viewOrdinal, setViewOrdinal] = useState<1 | 2>(partial === 2 ? 2 : 1);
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
  const analysis =
    ordinal === 1 ? course.attendance1 : course.attendance2;
  const partialId = partials.find((item) => item.ordinal === ordinal)?.id ?? null;
  const canEdit = editable && partialId !== null;

  useEffect(() => {
    let cancelled = false;

    if (!canEdit || !partialId) {
      setSheet(null);
      return;
    }

    setLoading(true);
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

  const unified = useMemo(
    () => unify(analysis, sheet),
    [analysis, sheet],
  );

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
        return { present, absent, justified, other, notRecorded };
      }),
    [unified],
  );

  const studentStats = useMemo(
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
  const atRisk = studentStats.filter(
    (student) => student.pct !== null && student.pct < 75,
  ).length;

  const applySheet = (result: AttendanceSheet) => {
    setSheet(result);
    setError(null);
  };

  const run = async (action: () => Promise<AttendanceSheet>, refresh = false) => {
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

  const bulk = async (session: UnifiedSession, state: 'present' | 'absent') => {
    if (!canEdit || !partialId || !session.id) return;
    await run(
      () => bulkSetAttendance(partialId, session.id!, state),
      true,
    );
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
      true,
    );
  };

  const removeSession = async (session: UnifiedSession) => {
    if (!canEdit || !session.id) return;
    if (!window.confirm(`¿Eliminar la sesión ${session.label}?`)) return;
    await run(() => deleteAttendanceSession(session.id!), true);
  };

  if (!analysis && !sheet) {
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
            {unified.students.length} estudiantes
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
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-center gap-2">
          <AlertTriangle size={16} /> {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi
          icon={CheckCircle2}
          label="Asistencia general"
          value={fmtPercent(overallPct, 1)}
          tone="emerald"
        />
        <Kpi
          icon={CalendarCheck}
          label="Sesiones realizadas"
          value={String(heldSessions)}
          hint={`de ${unified.sessions.length}`}
          tone="indigo"
        />
        <Kpi
          icon={Users}
          label="Estudiantes"
          value={String(unified.students.length)}
          tone="blue"
        />
        <Kpi
          icon={AlertTriangle}
          label="En riesgo (<75%)"
          value={String(atRisk)}
          tone="amber"
        />
      </div>

      {loading && (
        <div className="text-xs text-slate-500 flex items-center gap-2">
          <Loader2 size={13} className="animate-spin" /> Cargando hoja editable...
        </div>
      )}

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
          <div className="overflow-auto max-h-[560px]">
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 z-20 bg-white shadow-sm">
                <tr>
                  <th className="sticky left-0 z-30 bg-white text-left px-4 py-2 font-bold text-slate-600 min-w-[220px] border-b border-slate-200">
                    Estudiante
                  </th>
                  {unified.sessions.map((session, index) => {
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
                              onClick={() => bulk(session, 'present')}
                            >
                              <Check size={11} />
                            </IconButton>
                            <IconButton
                              title="Marcar todos ausentes"
                              onClick={() => bulk(session, 'absent')}
                            >
                              <X size={11} />
                            </IconButton>
                            <IconButton
                              title="Eliminar sesión"
                              onClick={() => removeSession(session)}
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
                {studentStats.map((student) => (
                  <tr key={student.carnet} className="hover:bg-slate-50/70">
                    <td className="sticky left-0 z-10 bg-white px-4 py-2 border-b border-slate-100">
                      <div className="font-semibold text-slate-800 truncate max-w-[200px]">
                        {student.name}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {student.carnet}
                      </div>
                    </td>
                    {unified.sessions.map((session, index) => {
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
                            onClick={() => cycle(session, student, index)}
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
                          student.pct !== null && student.pct < 75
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

      <Card>
        <CardHeader>
          <CardTitle>Resumen por estudiante</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Estudiante</TableHead>
                <TableHead className="text-right">Presente</TableHead>
                <TableHead className="text-right">Ausente</TableHead>
                <TableHead className="text-right">Justificado</TableHead>
                <TableHead className="text-right">% calculado</TableHead>
                <TableHead className="text-right">% oficial</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {studentStats.map((student) => (
                <TableRow key={student.carnet}>
                  <TableCell>
                    <div className="font-semibold text-slate-800 text-sm">
                      {student.name}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      {student.carnet}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono text-emerald-700">
                    {student.present}
                  </TableCell>
                  <TableCell className="text-right font-mono text-rose-700">
                    {student.absent}
                  </TableCell>
                  <TableCell className="text-right font-mono text-amber-700">
                    {student.justified}
                  </TableCell>
                  <TableCell className="text-right font-mono font-bold">
                    {fmtPercent(student.pct, 1)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-slate-500">
                    {fmtPercent(student.officialPct, 1)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sesiones</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sesión</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead className="text-right">Presentes</TableHead>
                <TableHead className="text-right">Ausentes</TableHead>
                <TableHead className="text-right">Justificados</TableHead>
                <TableHead className="text-right">Sin registrar</TableHead>
                <TableHead className="text-right">Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {unified.sessions.map((session, index) => {
                const stats = sessionStats[index];
                return (
                  <TableRow key={session.id ?? `${session.position}-${session.label}`}>
                    <TableCell className="font-semibold text-slate-700">
                      {session.label}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {session.date ?? '—'}
                    </TableCell>
                    <TableCell className="text-right font-mono text-emerald-700">
                      {stats.present}
                    </TableCell>
                    <TableCell className="text-right font-mono text-rose-700">
                      {stats.absent}
                    </TableCell>
                    <TableCell className="text-right font-mono text-amber-700">
                      {stats.justified}
                    </TableCell>
                    <TableCell className="text-right font-mono text-slate-400">
                      {stats.notRecorded}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={session.held ? 'success' : 'secondary'}>
                        {session.held ? 'Realizada' : 'Pendiente'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="text-xs text-slate-400">
        Nota: el porcentaje oficial se muestra tal como lo exporta el sistema. El cálculo
        propio usa presentes sobre sesiones registradas. La justificación no suma como
        presente.
      </div>
    </div>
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

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  hint?: string;
  tone: 'indigo' | 'blue' | 'emerald' | 'amber';
}) {
  const tones = {
    indigo: 'bg-indigo-50 text-indigo-600',
    blue: 'bg-blue-50 text-blue-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
  };

  return (
    <Card className="shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
            {label}
          </div>
          <div className={`h-7 w-7 rounded-lg flex items-center justify-center ${tones[tone]}`}>
            <Icon size={14} />
          </div>
        </div>
        <div className="text-2xl font-black text-slate-900 mt-1">{value}</div>
        {hint && <div className="text-[10px] text-slate-400 mt-0.5">{hint}</div>}
      </CardContent>
    </Card>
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
