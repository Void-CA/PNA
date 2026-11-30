import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { fmtPercent } from '@/shared/lib/format';
import { attendanceSymbol } from '@/features/classes/lib/format';
import { studentPath } from '@/features/classes/lib/paths';
import type { AttendanceState } from '@/features/classes/contracts/attendance';

import {
  type SessionStat,
  type StudentFilter,
  type StudentStat,
  type UnifiedSession,
  type UnifiedStudent,
} from './attendanceStats';
import { FilterButton, MiniStat, StateButton } from './AttendanceUi';

type SelectedStudent = StudentStat & { state: AttendanceState };

interface SessionRosterCardProps {
  classId: string;
  partial: 1 | 2;
  selectedSession: UnifiedSession;
  sessionsCount: number;
  selectedSessionIndex: number;
  selectedStats: SessionStat | null;
  canEdit: boolean;
  saving: boolean;
  absentees: SelectedStudent[];
  selectedStudents: SelectedStudent[];
  visibleStudents: SelectedStudent[];
  studentFilter: StudentFilter;
  highlight: string | null;
  onSelectSession: (index: number) => void;
  onRemoveSession: (session: UnifiedSession) => void;
  onBulk: (session: UnifiedSession, state: 'present' | 'absent') => void;
  onSetState: (
    student: UnifiedStudent & { state: AttendanceState },
    state: 'present' | 'absent' | 'justified' | 'not_recorded',
  ) => void;
  onFilterChange: (filter: StudentFilter) => void;
  onHighlight: (carnet: string) => void;
}

export function SessionRosterCard({
  classId,
  partial,
  selectedSession,
  sessionsCount,
  selectedSessionIndex,
  selectedStats,
  canEdit,
  saving,
  absentees,
  selectedStudents,
  visibleStudents,
  studentFilter,
  highlight,
  onSelectSession,
  onRemoveSession,
  onBulk,
  onSetState,
  onFilterChange,
  onHighlight,
}: SessionRosterCardProps) {
  return (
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
                onClick={() => onSelectSession(selectedSessionIndex - 1)}
                title="Sesión anterior"
              >
                <ChevronLeft size={15} />
              </Button>
              <span className="text-[11px] font-semibold text-slate-400">
                {selectedSessionIndex + 1} / {sessionsCount}
              </span>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={selectedSessionIndex >= sessionsCount - 1}
                onClick={() => onSelectSession(selectedSessionIndex + 1)}
                title="Sesión siguiente"
              >
                <ChevronRight size={15} />
              </Button>
            </div>
            {canEdit && selectedSession.id && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onRemoveSession(selectedSession)}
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
            <MiniStat label="Ausentes" value={selectedStats.absent} tone="rose" />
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
              onClick={() => onBulk(selectedSession, 'present')}
              disabled={saving}
              className="gap-1 bg-emerald-600 hover:bg-emerald-500"
            >
              <Check size={13} /> Todos presentes
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onBulk(selectedSession, 'absent')}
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
              onClick={() => onFilterChange('absent')}
              label="Ausentes"
              count={absentees.length}
            />
            <FilterButton
              active={studentFilter === 'unrecorded'}
              onClick={() => onFilterChange('unrecorded')}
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
              onClick={() => onFilterChange('justified')}
              label="Justificados"
              count={
                selectedStudents.filter((student) => student.state === 'justified')
                  .length
              }
            />
            <FilterButton
              active={studentFilter === 'all'}
              onClick={() => onFilterChange('all')}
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
                        onFilterChange('absent');
                        onHighlight(student.carnet);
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
                      to={studentPath(classId, student.carnet, { partial })}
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
                    onClick={() => onFilterChange('all')}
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
                    onClick={() => onFilterChange('all')}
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
                      to={studentPath(classId, student.carnet, { partial })}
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
                        onClick={() => onSetState(student, 'present')}
                        disabled={saving}
                        label="Presente"
                        tone="emerald"
                      >
                        ✓
                      </StateButton>
                      <StateButton
                        active={student.state === 'absent'}
                        onClick={() => onSetState(student, 'absent')}
                        disabled={saving}
                        label="Ausente"
                        tone="rose"
                      >
                        ✕
                      </StateButton>
                      <StateButton
                        active={student.state === 'justified'}
                        onClick={() => onSetState(student, 'justified')}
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
                        onClick={() => onSetState(student, 'not_recorded')}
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
  );
}

export function EmptySessionCard() {
  return (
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
  );
}
