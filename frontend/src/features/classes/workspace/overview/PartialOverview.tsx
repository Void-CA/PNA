import { Link, useNavigate } from 'react-router-dom';

import { Button } from '@/shared/ui/button';
import { evaluationPath, studentPath } from '@/features/classes/lib/paths';
import type { AttendanceAnalysis } from '@/features/classes/contracts/attendance';
import type {
  ClassProjection,
  PartialEvaluationAnalytics,
} from '@/features/classes/contracts/analytics';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { EvaluationDistribution } from '@/features/classes/lib/evaluationDistribution';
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
  analytics,
  projection,
}: {
  classId: string;
  course: CourseAnalysis;
  analysis: PartialAnalysis;
  attendance: AttendanceAnalysis | null;
  ordinal: 1 | 2;
  analytics: PartialEvaluationAnalytics | null;
  projection: ClassProjection | null;
}) {
  const navigate = useNavigate();
  const {
    applied,
    expectedTotal,
    observedTotal,
    pendingTotal,
    statusMode,
    distribution,
    statusData,
    evaluationData,
    statusCount,
    statusLabel,
    statusSummary,
    knownStatusCount,
    attendanceRiskCount,
    attention,
  } = usePartialOverviewData(
    course,
    analysis,
    attendance,
    ordinal,
    analytics,
    projection,
  );

  const openEvaluation = (datum: EvaluationDistribution) => {
    navigate(evaluationPath(classId, datum.id, { partial: ordinal }));
  };

  const hasAttendanceData = (attendance?.students ?? []).some(
    (student) => student.pct !== null,
  );
  const attendanceForUi = hasAttendanceData ? attendance : null;

  const note = [
    statusMode === 'projection'
      ? 'Proyección calculada con los puntos que quedan, incluidos los pendientes del parcial abierto. Los estados son Asegurado, Asequible, Condicional, Riesgoso o Imposible. No es una predicción.'
      : statusMode === 'outcome'
        ? 'Resultado del curso calculado con la nota final. La asistencia se evalúa aparte.'
        : 'No hay proyección disponible para este parcial.',
    attendanceForUi === null
      ? 'No hay asistencia registrada para este parcial.'
      : null,
  ]
    .filter(Boolean)
    .join(' ');

  const emptyText =
    knownStatusCount === 0 && attendanceForUi === null
      ? statusMode === 'projection'
        ? 'No hay datos suficientes para proyectar este parcial. No hay estudiantes con pérdida de derecho a examen.'
        : statusMode === 'outcome'
          ? 'No hay nota final para clasificar el resultado. No hay estudiantes con pérdida de derecho a examen.'
          : 'No hay notas ni asistencia con las que priorizar la atención en este parcial.'
      : knownStatusCount === 0
        ? statusMode === 'projection'
          ? 'No hay datos suficientes para proyectar este parcial. No hay estudiantes con pérdida de derecho a examen.'
          : statusMode === 'outcome'
            ? 'Resultado final no disponible: falta la nota final. No hay estudiantes con pérdida de derecho a examen.'
            : 'No hay notas para clasificar. No hay estudiantes con pérdida de derecho a examen.'
        : attendanceForUi === null
          ? statusMode === 'projection'
            ? 'Sin estudiantes que requieran atención por proyección. No hay asistencia registrada para este parcial.'
            : statusMode === 'outcome'
              ? 'Sin estudiantes reprobados. No hay asistencia registrada para este parcial.'
              : 'Sin estudiantes con pérdida de derecho a examen. No hay asistencia registrada para este parcial.'
          : statusMode === 'projection'
            ? 'Sin estudiantes que requieran atención por proyección o con pérdida de derecho a examen.'
            : statusMode === 'outcome'
              ? 'Sin estudiantes reprobados o con pérdida de derecho a examen.'
              : 'Sin estudiantes con pérdida de derecho a examen.';

  return (
    <div className="space-y-6">
      <PartialOverviewKpis
        classId={classId}
        ordinal={ordinal}
        analysis={analysis}
        attendance={attendanceForUi}
        statusMode={statusMode}
        statusCount={statusCount}
        statusLabel={statusLabel}
        statusSummary={statusSummary}
        knownStatusCount={knownStatusCount}
        expectedTotal={expectedTotal}
        observedTotal={observedTotal}
        pendingTotal={pendingTotal}
        attendanceRiskCount={attendanceRiskCount}
        applied={applied}
      />
      <PartialOverviewCharts
        classId={classId}
        ordinal={ordinal}
        distribution={distribution}
        statusMode={statusMode}
        statusData={statusData}
      />
      <PartialEvaluationChart
        data={evaluationData}
        onOpenEvaluation={openEvaluation}
      />
      <AttentionList
        title={
          attendanceForUi === null
            ? 'Atención académica'
            : knownStatusCount === 0
              ? 'Atención de asistencia'
              : statusMode === 'projection'
                ? 'Proyección y asistencia'
                : statusMode === 'outcome'
                  ? 'Resultado y asistencia'
                  : 'Atención de asistencia'
        }
        note={note || undefined}
        items={attention}
        emptyText={emptyText}
        emptyAction={
          knownStatusCount === 0 || attendanceForUi === null ? (
            <Button asChild variant="outline" size="sm">
              <Link to="/import">Importar archivos</Link>
            </Button>
          ) : undefined
        }
        academicMode={statusMode}
        showAcademic={statusMode !== 'none' && knownStatusCount > 0}
        showAttendance={attendanceForUi !== null}
        onOpen={(carnet) =>
          navigate(studentPath(classId, carnet, { partial: ordinal }))
        }
      />
      <PartialOverviewFooter classId={classId} ordinal={ordinal} />
    </div>
  );
}
