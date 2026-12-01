import {
  AlertTriangle,
  ClipboardCheck,
  Gauge,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';

import { StatCard } from '@/shared/components/StatCard';
import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';
import {
  evaluationsPath,
  studentsPath,
} from '@/features/classes/lib/paths';
import { ATTENDANCE_MIN_PCT, type AcademicRisk } from '@/features/classes/lib/risk';
import type { AttendanceAnalysis } from '@/features/classes/contracts/attendance';
import type { PartialAnalysis } from '@/features/classes/contracts/gradebook';
import { PartialPointsCard } from './PartialPointsCard';

export function PartialOverviewKpis({
  classId,
  ordinal,
  analysis,
  attendance,
  risks,
  academicRiskCount,
  knownRiskCount,
  knownStatusCount,
  riskBasis,
  statusMode,
  statusCount,
  statusLabel,
  statusSummary,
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
  risks: Record<AcademicRisk, number>;
  academicRiskCount: number;
  knownRiskCount: number;
  knownStatusCount: number;
  riskBasis: 'partial' | 'final' | 'mixed';
  statusMode: 'risk' | 'projection';
  statusCount: number;
  statusLabel: string;
  statusSummary: string;
  expectedTotal: number;
  observedTotal: number;
  pendingTotal: number | null;
  attendanceRiskCount: number;
  applied: number;
}) {
  const hasKnownRisk = knownRiskCount > 0;
  const showStatus =
    statusMode === 'projection' ? knownStatusCount > 0 : hasKnownRisk;
  const statusValue =
    statusMode === 'projection' ? statusCount : academicRiskCount;
  const totalEvaluations = analysis.evaluations.length;
  const pendingEvaluations = Math.max(totalEvaluations - applied, 0);
  const riskLabel =
    ordinal === 1
      ? 'Rendimiento'
      : riskBasis === 'partial'
        ? 'Rendimiento · 2.º parcial'
        : riskBasis === 'mixed'
          ? 'Rendimiento acumulado o del parcial'
          : 'Rendimiento';
  const projectionTone =
    statusMode === 'projection'
      ? statusCount > 0
        ? 'amber'
        : 'emerald'
      : !hasKnownRisk
        ? 'slate'
        : academicRiskCount > 0
          ? 'amber'
          : 'emerald';

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
      <PartialPointsCard
        observedTotal={observedTotal}
        expectedTotal={expectedTotal}
      />
      <StatCard
        icon={Gauge}
        label="Rendimiento del parcial"
        value={fmtPercent(analysis.class.overall_performance, 0)}
        hint={`${fmtScore(analysis.class.evaluated_total)} de ${fmtScore(
          expectedTotal,
        )} pts evaluados`}
        tone="blue"
        to={studentsPath(classId, { partial: ordinal })}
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
      <StatCard
        icon={AlertTriangle}
        label={statusMode === 'projection' ? statusLabel : riskLabel}
        value={showStatus ? String(statusValue) : '—'}
        hint={
          showStatus
            ? statusMode === 'projection'
              ? statusSummary
              : `${risks.attention} atención · ${
                  risks.at_risk + risks.high_risk
                } con rendimiento bajo${
                  risks.no_data > 0 ? ` · ${risks.no_data} sin datos` : ''
                }`
            : 'sin datos suficientes para clasificar'
        }
        tone={projectionTone}
        to={
          showStatus
            ? studentsPath(
                classId,
                statusMode === 'projection'
                  ? { partial: ordinal, projection: 'risk' }
                  : { partial: ordinal, risk: 'risk' },
              )
            : undefined
        }
      />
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
