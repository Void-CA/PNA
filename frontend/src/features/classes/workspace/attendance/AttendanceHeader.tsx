import { partialLabel } from '@/features/classes/lib/format';
import { ATTENDANCE_MIN_PCT } from '@/features/classes/lib/risk';
import type { PartialSelection } from '../../contracts/selection';
import { activeTabClass, inactiveTabClass } from './AttendanceUi';
import type { SessionView } from './useAttendanceView';

export function AttendanceHeader({
  partial,
  ordinal,
  onOrdinalChange,
  view,
  onViewChange,
  sessionCount,
  studentCount,
  heldSessions,
}: {
  partial: PartialSelection;
  ordinal: 1 | 2;
  onOrdinalChange: (ordinal: 1 | 2) => void;
  view: SessionView;
  onViewChange: (view: SessionView) => void;
  sessionCount: number;
  studentCount: number;
  heldSessions: number;
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
      <div>
        <h2 className="text-xl font-black text-slate-900">Asistencia</h2>
        <p className="text-sm text-slate-500">
          {sessionCount} sesiones · {heldSessions} realizadas · {studentCount}{' '}
          estudiantes · mínimo {ATTENDANCE_MIN_PCT}% por parcial · solo lectura
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {partial === 'final' && (
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => onOrdinalChange(1)}
              aria-pressed={ordinal === 1}
              className={ordinal === 1 ? activeTabClass : inactiveTabClass}
            >
              {partialLabel(1)}
            </button>
            <button
              type="button"
              onClick={() => onOrdinalChange(2)}
              aria-pressed={ordinal === 2}
              className={ordinal === 2 ? activeTabClass : inactiveTabClass}
            >
              {partialLabel(2)}
            </button>
          </div>
        )}
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => onViewChange('sessions')}
            aria-pressed={view === 'sessions'}
            className={view === 'sessions' ? activeTabClass : inactiveTabClass}
          >
            Sesiones
          </button>
          <button
            type="button"
            onClick={() => onViewChange('matrix')}
            aria-pressed={view === 'matrix'}
            className={view === 'matrix' ? activeTabClass : inactiveTabClass}
          >
            Matriz
          </button>
        </div>
      </div>
    </div>
  );
}
