import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronDown } from 'lucide-react';

import { studentPath } from '@/features/classes/lib/paths';
import type { StudentFilter } from './attendanceStats';
import { FilterButton } from './AttendanceUi';
import type { SelectedStudent } from './sessionRosterTypes';

export function SessionRosterFilters({
  classId,
  partial,
  absentees,
  selectedStudents,
  studentFilter,
  onFilterChange,
  onHighlight,
}: {
  classId: string;
  partial: 1 | 2;
  absentees: SelectedStudent[];
  selectedStudents: SelectedStudent[];
  studentFilter: StudentFilter;
  onFilterChange: (filter: StudentFilter) => void;
  onHighlight: (carnet: string) => void;
}) {
  return (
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
                student.state === 'not_recorded' || student.state === undefined,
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
                    <span className="block font-mono text-[10px] text-slate-500">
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
  );
}
