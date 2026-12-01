import { AlertTriangle, ShieldAlert, TrendingUp, Users } from 'lucide-react';

import { StatCard } from '@/shared/components/StatCard';
import { fmtNumber } from '@/shared/lib/format';
import { partialLabel } from '@/features/classes/lib/format';
import { studentsPath } from '@/features/classes/lib/paths';
import { ATTENDANCE_MIN_PCT } from '@/features/classes/lib/risk';
import type { CourseAnalysis } from '@/features/classes/contracts/course';

export function FinalOverviewKpis({
  classId,
  course,
  academicRiskCount,
  academicNoDataCount,
  finalKnownCount,
  missingPartial,
  attendanceRiskCount,
  hasAttendance,
}: {
  classId: string;
  course: CourseAnalysis;
  academicRiskCount: number;
  academicNoDataCount: number;
  finalKnownCount: number;
  missingPartial: 1 | 2 | null;
  attendanceRiskCount: number;
  hasAttendance: boolean;
}) {
  const hasKnownFinals = finalKnownCount > 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <StatCard
        icon={Users}
        label="Estudiantes"
        value={String(course.class.student_count)}
        hint={`${course.class.partial1_students} en el primer parcial · ${course.class.partial2_students} en el segundo`}
        tone="indigo"
        to={studentsPath(classId, { partial: 'final' })}
      />
      <StatCard
        icon={TrendingUp}
        label={
          course.class.finals_are_definitive
            ? 'Promedio final'
            : 'Promedio acumulado'
        }
        value={fmtNumber(course.class.average_final, 1)}
        hint={
          course.class.average_final === null
            ? missingPartial
              ? `sin nota final: falta el ${partialLabel(missingPartial).toLowerCase()}`
              : 'sin nota final'
            : course.class.finals_are_definitive
              ? 'promedio de los dos parciales'
              : `provisional: ${finalKnownCount} de ${course.class.student_count} con nota final`
        }
        tone="blue"
        to={
          hasKnownFinals
            ? studentsPath(classId, {
                partial: 'final',
                sort: 'final',
                dir: 'desc',
              })
            : undefined
        }
      />
      <StatCard
        icon={AlertTriangle}
        label="Riesgo académico"
        value={hasKnownFinals ? String(academicRiskCount) : '—'}
        hint={
          hasKnownFinals
            ? `${course.class.approved_count} aprobados · ${
                course.class.in_progress_count
              } en curso${
                academicNoDataCount > 0
                  ? ` · ${academicNoDataCount} sin nota final`
                  : ''
              }`
            : missingPartial
              ? `sin nota final: falta el ${partialLabel(missingPartial).toLowerCase()}`
              : 'sin datos suficientes para clasificar'
        }
        tone={!hasKnownFinals ? 'slate' : academicRiskCount > 0 ? 'amber' : 'emerald'}
        to={
          hasKnownFinals
            ? studentsPath(classId, { partial: 'final', risk: 'risk' })
            : undefined
        }
      />
      <StatCard
        icon={ShieldAlert}
        label="Sin derecho a examen"
        value={hasAttendance ? String(attendanceRiskCount) : '—'}
        hint={
          hasAttendance
            ? `mínimo ${ATTENDANCE_MIN_PCT}% por parcial`
            : 'sin datos de asistencia'
        }
        tone={attendanceRiskCount > 0 ? 'rose' : 'teal'}
        to={
          hasAttendance
            ? studentsPath(classId, {
                partial: 'final',
                attendance: 'lost',
              })
            : undefined
        }
      />
    </div>
  );
}
