import { Link } from 'react-router-dom';

import { Badge } from '@/shared/ui/badge';
import { fmtPercent } from '@/shared/lib/format';
import { attendanceSymbol } from '@/features/classes/lib/format';
import { studentPath } from '@/features/classes/lib/paths';
import type { AttendanceState } from '@/features/classes/contracts/attendance';
import type {
  StudentFilter,
  UnifiedSession,
  UnifiedStudent,
} from './attendanceStats';
import { StateButton } from './AttendanceUi';
import type { SelectedStudent } from './sessionRosterTypes';

export function SessionRosterList({
  classId,
  partial,
  selectedSession,
  canEdit,
  saving,
  absentees,
  selectedStudents,
  visibleStudents,
  studentFilter,
  highlight,
  onSetState,
  onFilterChange,
}: {
  classId: string;
  partial: 1 | 2;
  selectedSession: UnifiedSession;
  canEdit: boolean;
  saving: boolean;
  absentees: SelectedStudent[];
  selectedStudents: SelectedStudent[];
  visibleStudents: SelectedStudent[];
  studentFilter: StudentFilter;
  highlight: string | null;
  onSetState: (
    student: UnifiedStudent & { state: AttendanceState },
    state: 'present' | 'absent' | 'justified' | 'not_recorded',
  ) => void;
  onFilterChange: (filter: StudentFilter) => void;
}) {
  return (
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
                <div className="font-mono text-[10px] text-slate-500">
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
                      student.state === 'not_recorded' || student.state === undefined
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
  );
}
