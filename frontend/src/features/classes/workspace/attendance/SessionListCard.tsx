import { Alert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { fmtPercent } from '@/shared/lib/format';
import { ATTENDANCE_MIN_PCT } from '@/features/classes/lib/risk';

import {
  type CalendarCell,
  type DatedSessionEntry,
  type SessionStat,
  type UnifiedSession,
} from './attendanceStats';
import { selectorActiveClass, selectorInactiveClass } from './AttendanceUi';
import { SessionCalendar } from './SessionCalendar';

interface SessionListCardProps {
  sessions: UnifiedSession[];
  sessionStats: SessionStat[];
  selectedSessionIndex: number;
  selectorView: 'list' | 'calendar';
  onSelectorViewChange: (view: 'list' | 'calendar') => void;
  monthKey: string;
  months: string[];
  cells: (CalendarCell | null)[];
  sessionsByDate: Map<string, DatedSessionEntry>;
  undated: { session: UnifiedSession; index: number }[];
  onSelect: (index: number) => void;
  onMonthChange: (month: string) => void;
}

export function SessionListCard({
  sessions,
  sessionStats,
  selectedSessionIndex,
  selectorView,
  onSelectorViewChange,
  monthKey,
  months,
  cells,
  sessionsByDate,
  undated,
  onSelect,
  onMonthChange,
}: SessionListCardProps) {
  return (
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
              onClick={() => onSelectorViewChange('calendar')}
              className={
                selectorView === 'calendar'
                  ? selectorActiveClass
                  : selectorInactiveClass
              }
            >
              Calendario
            </button>
            <button
              onClick={() => onSelectorViewChange('list')}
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
        {sessions.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
            Todavía no hay sesiones. Crea la primera arriba.
          </div>
        )}
        {sessions.length > 0 && selectorView === 'calendar' && months.length > 0 ? (
          <SessionCalendar
            monthKey={monthKey}
            months={months}
            cells={cells}
            sessionsByDate={sessionsByDate}
            sessionStats={sessionStats}
            selectedSessionIndex={selectedSessionIndex}
            undated={undated}
            onSelect={onSelect}
            onMonthChange={onMonthChange}
          />
        ) : (
          <>
            {selectorView === 'calendar' && sessions.length > 0 && (
              <Alert tone="warning" compact>
                No hay fechas válidas para el calendario. Usa la vista Lista.
              </Alert>
            )}
            {sessions.map((session, index) => {
              const stats = sessionStats[index];
              const selected = index === selectedSessionIndex;
              return (
                <button
                  key={session.id ?? `${session.position}-${session.label}`}
                  onClick={() => onSelect(index)}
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
                      <div className="text-[11px] text-slate-500">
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
  );
}
