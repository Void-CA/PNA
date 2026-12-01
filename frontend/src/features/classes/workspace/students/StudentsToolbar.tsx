import { RotateCcw, Search } from 'lucide-react';

import type {
  AttendanceFilter,
  ProjectionFilter,
  RiskFilter,
  StudentStatusMode,
} from './studentRows';

export function StudentsToolbar({
  search,
  onSearchChange,
  statusMode,
  riskFilter,
  projectionFilter,
  attendanceFilter,
  onRiskChange,
  onProjectionChange,
  onAttendanceChange,
  hasFilters,
  onReset,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  statusMode: StudentStatusMode;
  riskFilter: RiskFilter;
  projectionFilter: ProjectionFilter;
  attendanceFilter: AttendanceFilter;
  onRiskChange: (value: RiskFilter) => void;
  onProjectionChange: (value: ProjectionFilter) => void;
  onAttendanceChange: (value: AttendanceFilter) => void;
  hasFilters: boolean;
  onReset: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
      <h2 className="text-xl font-black text-slate-900">Estudiantes</h2>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
          <input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Buscar por nombre o carnet..."
            className="w-64 pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        {statusMode === 'risk' && (
          <select
            value={riskFilter}
            onChange={(event) => onRiskChange(event.target.value as RiskFilter)}
            aria-label="Filtrar por riesgo académico"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Riesgo: todos</option>
            <option value="risk">En riesgo (cualquiera)</option>
            <option value="on_track">Al día</option>
            <option value="attention">Atención</option>
            <option value="at_risk">En riesgo</option>
            <option value="high_risk">Riesgo alto</option>
            <option value="no_data">Sin datos</option>
          </select>
        )}
        {statusMode === 'projection' && (
          <select
            value={projectionFilter}
            onChange={(event) =>
              onProjectionChange(event.target.value as ProjectionFilter)
            }
            aria-label="Filtrar por proyección"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Proyección: todas</option>
            <option value="risk">Requieren atención</option>
            <option value="assured">Asegurado</option>
            <option value="feasible">Asequible</option>
            <option value="conditional">Condicional</option>
            <option value="risky">Riesgoso</option>
            <option value="impossible">Imposible</option>
            <option value="unknown">Sin datos</option>
          </select>
        )}
        <select
          value={attendanceFilter}
          onChange={(event) =>
            onAttendanceChange(event.target.value as AttendanceFilter)
          }
          aria-label="Filtrar por derecho a examen"
          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="all">Asistencia: todos</option>
          <option value="preserved">Conserva derecho</option>
          <option value="lost">Sin derecho</option>
          <option value="no_data">Sin datos</option>
        </select>
        {hasFilters && (
          <button
            onClick={onReset}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-700"
          >
            <RotateCcw size={12} /> Limpiar
          </button>
        )}
      </div>
    </div>
  );
}
