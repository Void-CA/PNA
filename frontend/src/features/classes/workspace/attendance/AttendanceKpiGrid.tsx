import { CalendarCheck, CheckCircle2, UserX, Users } from 'lucide-react';

import { StatCard } from '@/shared/components/StatCard';
import { fmtPercent } from '@/shared/lib/format';
import { ATTENDANCE_MIN_PCT } from '@/features/classes/lib/risk';
import { studentsPath } from '@/features/classes/lib/paths';

export function AttendanceKpiGrid({
  classId,
  ordinal,
  overallPct,
  heldSessions,
  sessionCount,
  studentCount,
  withoutRight,
}: {
  classId: string;
  ordinal: 1 | 2;
  overallPct: number | null;
  heldSessions: number;
  sessionCount: number;
  studentCount: number;
  withoutRight: number;
}) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <StatCard
        icon={CheckCircle2}
        label="Asistencia general"
        value={fmtPercent(overallPct, 1)}
        hint={`mínimo ${ATTENDANCE_MIN_PCT}%`}
        tone="emerald"
      />
      <StatCard
        icon={CalendarCheck}
        label="Sesiones realizadas"
        value={String(heldSessions)}
        hint={`de ${sessionCount}`}
        tone="indigo"
      />
      <StatCard
        icon={Users}
        label="Estudiantes"
        value={String(studentCount)}
        tone="blue"
        to={studentsPath(classId, { partial: ordinal })}
      />
      <StatCard
        icon={UserX}
        label={`Sin derecho (<${ATTENDANCE_MIN_PCT}%)`}
        value={String(withoutRight)}
        hint="por parcial"
        tone={withoutRight > 0 ? 'amber' : 'emerald'}
        to={studentsPath(classId, {
          partial: ordinal,
          attendance: 'lost',
        })}
      />
    </div>
  );
}
