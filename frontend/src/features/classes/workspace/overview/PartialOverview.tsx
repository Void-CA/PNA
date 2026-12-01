import { Link, useNavigate } from 'react-router-dom';

import { Button } from '@/shared/ui/button';
import { evaluationPath, studentPath } from '@/features/classes/lib/paths';
import type { AttendanceAnalysis } from '@/features/classes/contracts/attendance';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { EvaluationAverageDatum } from '@/features/classes/lib/evaluationChartData';
import type { PartialAnalysis } from '@/features/classes/contracts/gradebook';
import { AttentionList } from './AttentionList';
import { PartialEvaluationChart } from './PartialEvaluationChart';
import { PartialOverviewCharts } from './PartialOverviewCharts';
import { PartialOverviewFooter } from './PartialOverviewFooter';
import { PartialOverviewKpis } from './PartialOverviewKpis';
import { usePartialOverviewData } from './usePartialOverviewData';

export function PartialOverview({
  classId,
  course,
  analysis,
  attendance,
  ordinal,
}: {
  classId: string;
  course: CourseAnalysis;
  analysis: PartialAnalysis;
  attendance: AttendanceAnalysis | null;
  ordinal: 1 | 2;
}) {
  const navigate = useNavigate();
  const {
    applied,
    distribution,
    risks,
    riskData,
    evaluationData,
    academicRiskCount,
    knownRiskCount,
    riskBasis,
    attendanceRiskCount,
    attention,
  } = usePartialOverviewData(course, analysis, attendance, ordinal);

  const openEvaluation = (datum: EvaluationAverageDatum) => {
    navigate(evaluationPath(classId, datum.id, { partial: ordinal }));
  };

  const hasAttendanceData = (attendance?.students ?? []).some(
    (student) => student.pct !== null,
  );
  const attendanceForUi = hasAttendanceData ? attendance : null;

  const note = [
    ordinal === 2 && riskBasis === 'partial'
      ? 'Riesgo calculado con el avance del segundo parcial; la nota final requiere el primer parcial.'
      : null,
    ordinal === 2 && riskBasis === 'mixed'
      ? 'Riesgo calculado con la nota final cuando existe; si falta, con el avance del segundo parcial.'
      : null,
    attendanceForUi === null
      ? 'No hay asistencia registrada para este parcial.'
      : null,
  ]
    .filter(Boolean)
    .join(' ');

  const emptyText =
    knownRiskCount === 0 && attendanceForUi === null
      ? 'No hay notas ni asistencia con las que priorizar la atención en este parcial.'
      : knownRiskCount === 0
        ? 'No se puede calcular el riesgo académico con las notas de este parcial. No hay estudiantes con pérdida de derecho a examen.'
        : attendanceForUi === null
          ? 'Sin estudiantes en riesgo académico. No hay asistencia registrada para este parcial.'
          : 'Sin estudiantes en riesgo académico o de asistencia.';

  return (
    <div className="space-y-6">
      <PartialOverviewKpis
        classId={classId}
        ordinal={ordinal}
        analysis={analysis}
        attendance={attendanceForUi}
        risks={risks}
        academicRiskCount={academicRiskCount}
        knownRiskCount={knownRiskCount}
        riskBasis={riskBasis}
        attendanceRiskCount={attendanceRiskCount}
        applied={applied}
      />
      <PartialOverviewCharts
        classId={classId}
        ordinal={ordinal}
        distribution={distribution}
        riskData={riskData}
        riskBasis={riskBasis}
      />
      <PartialEvaluationChart
        data={evaluationData}
        onOpenEvaluation={openEvaluation}
      />
      <AttentionList
        title={
          attendanceForUi === null
            ? 'Atención académica'
            : knownRiskCount === 0
              ? 'Atención de asistencia'
              : 'Atención académica y de asistencia'
        }
        note={note || undefined}
        items={attention}
        emptyText={emptyText}
        emptyAction={
          knownRiskCount === 0 || attendanceForUi === null ? (
            <Button asChild variant="outline" size="sm">
              <Link to="/import">Importar archivos</Link>
            </Button>
          ) : undefined
        }
        showAcademic={knownRiskCount > 0}
        showAttendance={attendanceForUi !== null}
        onOpen={(carnet) =>
          navigate(studentPath(classId, carnet, { partial: ordinal }))
        }
      />
      <PartialOverviewFooter
        classId={classId}
        ordinal={ordinal}
        analysis={analysis}
      />
    </div>
  );
}
