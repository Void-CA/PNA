import { AlertTriangle, ShieldAlert, TrendingUp, Users } from 'lucide-react';

import { StatCard } from '@/shared/components/StatCard';
import { fmtNumber, fmtScore } from '@/shared/lib/format';
import { evaluationsPath, studentsPath } from '@/features/classes/lib/paths';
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
  riskBasis,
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
  riskBasis: 'partial' | 'final' | 'mixed';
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

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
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
        hint={`sobre ${fmtScore(analysis.class.declared_total)} pts`}
        tone="blue"
        to={evaluationsPath(classId, { partial: ordinal })}
      />
      <StatCard
        icon={AlertTriangle}
        label={riskLabel}
        value={hasKnownRisk ? String(academicRiskCount) : '—'}
        hint={
          hasKnownRisk
            ? `${risks.attention} atención · ${
                risks.at_risk + risks.high_risk
              } en riesgo${risks.no_data > 0 ? ` · ${risks.no_data} sin datos` : ''}`
            : 'sin datos suficientes para clasificar'
        }
        tone={!hasKnownRisk ? 'slate' : academicRiskCount > 0 ? 'amber' : 'emerald'}
        to={
          hasKnownRisk
            ? studentsPath(classId, { partial: ordinal, risk: 'risk' })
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
    </div>
  );
}
