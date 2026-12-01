import { CalendarCheck, ClipboardCheck } from 'lucide-react';

import { StatCard } from '@/shared/components/StatCard';
import type { AttendanceAnalysis } from '@/features/classes/contracts/attendance';

export function EvaluationsKpiGrid({
  applied,
  total,
  attendance,
}: {
  applied: number;
  total: number;
  attendance: AttendanceAnalysis | null;
}) {
  const pending = Math.max(total - applied, 0);
  const heldSessions = attendance?.class.held_sessions ?? null;
  const sessionCount = attendance?.class.session_count ?? 0;

  const encountersHint =
    attendance === null
      ? 'sin asistencia del parcial'
      : `de ${sessionCount} encuentro${sessionCount === 1 ? '' : 's'} registrado${
          sessionCount === 1 ? '' : 's'
        }`;

  const appliedHint =
    total === 0
      ? 'sin evaluaciones registradas'
      : `de ${total} evaluación${total === 1 ? '' : 'es'}${
          pending === 0
            ? ' · todas aplicadas'
            : ` · ${pending} pendiente${pending === 1 ? '' : 's'}`
        }`;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <StatCard
        icon={CalendarCheck}
        label="Encuentros realizados"
        value={heldSessions === null ? '—' : String(heldSessions)}
        hint={encountersHint}
        tone="teal"
      />
      <StatCard
        icon={ClipboardCheck}
        label="Evaluaciones aplicadas"
        value={String(applied)}
        hint={appliedHint}
        tone="indigo"
      />
    </div>
  );
}
