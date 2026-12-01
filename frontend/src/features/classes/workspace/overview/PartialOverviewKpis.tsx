import {
  AlertTriangle,
  CalendarCheck,
  ClipboardCheck,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';

import { StatCard } from '@/shared/components/StatCard';
import { fmtNumber, fmtScore } from '@/shared/lib/format';
import {
  attendancePath,
  evaluationsPath,
  studentsPath,
} from '@/features/classes/lib/paths';
import { ATTENDANCE_MIN_PCT, type AcademicRisk } from '@/features/classes/lib/risk';
import type { AttendanceAnalysis } from '@/features/classes/contracts/attendance';
import type { PartialAnalysis } from '@/features/classes/contracts/gradebook';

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
  pendingTotal: number | null;
  attendanceRiskCount: number;
  applied: number;
}) {
  const hasKnownRisk = knownRiskCount > 0;
  const riskLabel =
    ordinal === 1
      ? 'Riesgo académico'
      : riskBasis === 'partial'
        ? 'Riesgo · 2.º parcial'
        : riskBasis === 'mixed'
          ? 'Riesgo acumulado o del parcial'
          : 'Riesgo académico';
  const showStatus =
    statusMode === 'projection' ? knownStatusCount > 0 : hasKnownRisk;
  const statusValue =
    statusMode === 'projection' ? statusCount : academicRiskCount;
  const totalEvaluations = analysis.evaluations.length;
  const pendingEvaluations = Math.max(totalEvaluations - applied, 0);
  const heldSessions = attendance?.class.held_sessions ?? null;
  const sessionCount = attendance?.class.session_count ?? 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
      <StatCard
        icon={Users}
        label="Estudiantes"
        value={String(analysis.class.student_count)}
        hint={`${applied} de ${analysis.class.evaluation_count} evaluaciones`}
        tone="indigo"
        to={studentsPath(classId, { partial: ordinal })}
      />
      <StatCard
        icon={TrendingUp}
        label="Promedio del parcial"
        value={fmtNumber(analysis.class.overall_average, 1)}
        hint={`sobre ${fmtScore(expectedTotal)} pts${
          pendingTotal !== null && pendingTotal > 0
            ? ` · ${fmtNumber(pendingTotal, 0)} pendientes`
            : ''
        }`}
        tone="blue"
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
                } en riesgo${
                  risks.no_data > 0 ? ` · ${risks.no_data} sin datos` : ''
                }`
            : 'sin datos suficientes para clasificar'
        }
        tone={
          statusMode === 'projection'
            ? 'indigo'
            : !hasKnownRisk
              ? 'slate'
              : academicRiskCount > 0
                ? 'amber'
                : 'emerald'
        }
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
        tone="indigo"
        to={evaluationsPath(classId, { partial: ordinal })}
      />
      <StatCard
        icon={CalendarCheck}
        label="Encuentros realizados"
        value={heldSessions === null ? '—' : String(heldSessions)}
        hint={
          attendance
            ? `de ${sessionCount} encuentro${
                sessionCount === 1 ? '' : 's'
              } registrado${sessionCount === 1 ? '' : 's'}`
            : 'sin asistencia del parcial'
        }
        tone="teal"
        to={
          attendance ? attendancePath(classId, { partial: ordinal }) : undefined
        }
      />
    </div>
  );
}
