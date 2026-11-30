import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Badge } from '@/shared/ui/badge';

import {
  formatMonthLabel,
  type CalendarCell,
  type DatedSessionEntry,
  type SessionStat,
  type UnifiedSession,
} from './attendanceStats';

export function SessionCalendar({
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
  sessionStats: SessionStat[];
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

      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">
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
                    <span className="text-[9px] font-bold text-rose-700">
                      {stats.absent}
                    </span>
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[10px] text-slate-500">
        <span>● sesión</span>
        <span>n = ausentes</span>
      </div>

      {undated.length > 0 && (
        <div className="space-y-1.5 border-t border-slate-100 pt-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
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
