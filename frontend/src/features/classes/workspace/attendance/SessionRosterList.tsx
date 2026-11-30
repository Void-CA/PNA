import { Link } from 'react-router-dom';

import { fmtPercent } from '@/shared/lib/format';
import { attendanceSymbol } from '@/features/classes/lib/format';
import { studentPath } from '@/features/classes/lib/paths';
import type { StudentFilter } from './attendanceStats';
import { stateClass } from './attendanceStats';import type { SelectedStudent } from './sessionRosterTypes';

export function SessionRosterList({
  classId,
  partial,
  absentees,
  selectedStudents,
  visibleStudents,
  studentFilter,
  highlight,
  onFilterChange,
}: {
  classId: string;
  partial: 1 | 2;
  absentees: SelectedStudent[];
  selectedStudents: SelectedStudent[];
  visibleStudents: SelectedStudent[];
  studentFilter: StudentFilter;
  highlight: string | null;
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
              <span
                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center self-start rounded-md text-sm font-bold sm:self-auto ${stateClass(student.state)}`}
                title={attendanceSymbol(student.state) || 'Sin registrar'}
              >
                {attendanceSymbol(student.state) || '—'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
