import {
  AlertTriangle,
  ClipboardCheck,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';

import { StatCard } from '@/shared/components/StatCard';
import { fmtNumber, fmtScore } from '@/shared/lib/format';
import {
  evaluationsPath,
  studentsPath,
} from '@/features/classes/lib/paths';
import { ATTENDANCE_MIN_PCT } from '@/features/classes/lib/risk';
import type { AttendanceAnalysis } from '@/features/classes/contracts/attendance';
import type { PartialAnalysis } from '@/features/classes/contracts/gradebook';
import type { PartialOverviewStatusMode } from './usePartialOverviewData';
import { PartialPointsCard } from './PartialPointsCard';

export function PartialOverviewKpis({
  classId,
  ordinal,
  analysis,
  attendance,
  statusMode,
  statusCount,
  statusLabel,
  statusSummary,
  knownStatusCount,
  expectedTotal,
  observedTotal,
  pendingTotal,
  attendanceRiskCount,
  applied,
}: {
  classId: string;
  ordinal: 1 | 2;
  analysis: PartialAnalysis;
  attendance: AttendanceAnalysis | null;
  statusMode: PartialOverviewStatusMode;
  statusCount: number;
  statusLabel: string;
  statusSummary: string;
  knownStatusCount: number;
  expectedTotal: number;
  observedTotal: number;
  pendingTotal: number | null;
  attendanceRiskCount: number;
  applied: number;
}) {
  const totalEvaluations = analysis.evaluations.length;
  const pendingEvaluations = Math.max(totalEvaluations - applied, 0);
  const showStatus = statusMode !== 'none' && knownStatusCount > 0;
  const statusTone =
    statusMode === 'projection'
      ? statusCount > 0
        ? 'amber'
        : 'emerald'
      : statusCount > 0
        ? 'rose'
        : 'emerald';

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
      <PartialPointsCard
        observedTotal={observedTotal}
        expectedTotal={expectedTotal}
      />
      <StatCard
        icon={TrendingUp}
        label="Promedio del parcial"
        value={fmtNumber(analysis.class.overall_average, 1)}
        hint={`${fmtScore(analysis.class.evaluated_total)} pts evaluados${
          pendingTotal !== null && pendingTotal > 0
            ? ` · ${fmtNumber(pendingTotal, 0)} pendientes`
            : ''
        }`}
        tone="indigo"
        to={evaluationsPath(classId, { partial: ordinal })}
      />
      {statusMode !== 'none' && (
        <StatCard
          icon={AlertTriangle}
          label={statusLabel}
          value={showStatus ? String(statusCount) : '—'}
          hint={
            showStatus
              ? statusSummary
              : 'sin datos suficientes para clasificar'
          }
          tone={statusTone}
          to={
            showStatus
              ? statusMode === 'projection'
                ? studentsPath(classId, { partial: ordinal, projection: 'risk' })
                : studentsPath(classId, { partial: 'final', range: 'fail' })
              : undefined
          }
        />
      )}
      <StatCard
        icon={ShieldAlert}
        label="Sin derecho a examen"
        value={attendance ? String(attendanceRiskCount) : '—'}
        hint={
          attendance
            ? `${attendance.class.student_count} con asistencia · mínimo ${ATTENDANCE_MIN_PCT}%`
            : 'sin datos de asistencia'
        }
        tone={attendanceRiskCount > 0 ? 'rose' : 'teal'}
        to={
          attendance
            ? studentsPath(classId, { partial: ordinal, attendance: 'lost' })
            : undefined
        }
      />
      <StatCard
        icon={ClipboardCheck}
        label="Evaluaciones aplicadas"
        value={String(applied)}
        hint={
          totalEvaluations === 0
            ? 'sin evaluaciones registradas'
            : `de ${totalEvaluations} evaluación${
                totalEvaluations === 1 ? '' : 'es'
              }${
                pendingEvaluations === 0
                  ? ' · todas aplicadas'
                  : ` · ${pendingEvaluations} pendiente${
                      pendingEvaluations === 1 ? '' : 's'
                    }`
              }`
        }
        tone="slate"
        to={evaluationsPath(classId, { partial: ordinal })}
      />
    </div>
  );
}
