import { Link, useNavigate } from 'react-router-dom';

import { Button } from '@/shared/ui/button';
import { studentPath } from '@/features/classes/lib/paths';
import { partialLabel } from '@/features/classes/lib/format';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import { AttentionList } from './AttentionList';
import { FinalComparisonChart } from './FinalComparisonChart';
import { FinalOverviewCharts } from './FinalOverviewCharts';
import { FinalOverviewFooter } from './FinalOverviewFooter';
import { FinalOverviewKpis } from './FinalOverviewKpis';
import { useFinalOverviewData } from './useFinalOverviewData';

export function FinalOverview({
  classId,
  course,
}: {
  classId: string;
  course: CourseAnalysis;
}) {
  const navigate = useNavigate();
  const {
    distribution,
    outcomeData,
    comparison,
    academicRiskCount,
    academicNoDataCount,
    finalKnownCount,
    missingPartial,
    attendanceRiskCount,
    hasAttendance,
    attention,
  } = useFinalOverviewData(course);

  const note = [
    finalKnownCount === 0 && missingPartial
      ? `Falta el ${partialLabel(missingPartial).toLowerCase()}: sin esa nota no se puede calcular el riesgo final.`
      : null,
    finalKnownCount > 0 && academicNoDataCount > 0
      ? `${academicNoDataCount} estudiantes todavía no tienen nota final.`
      : null,
    !hasAttendance ? 'No hay asistencia registrada.' : null,
  ]
    .filter(Boolean)
    .join(' ');

  const emptyText =
    finalKnownCount === 0 && !hasAttendance
      ? 'No hay nota final ni asistencia para priorizar la atención.'
      : finalKnownCount === 0
        ? 'Riesgo académico no disponible: falta la nota final. No hay estudiantes con pérdida de derecho a examen.'
        : !hasAttendance
          ? 'Sin estudiantes en riesgo académico. No hay asistencia registrada.'
          : 'Sin estudiantes en riesgo académico o de asistencia.';

  return (
    <div className="space-y-6">
      {!course.class.finals_are_definitive && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="text-xs leading-relaxed">
            <span className="font-semibold">Resultados provisionales.</span>{' '}
            {missingPartial
              ? `Falta el ${partialLabel(
                  missingPartial,
                ).toLowerCase()}. La nota final se calcula cuando ambos parciales tienen notas.`
              : 'La nota final se calcula mientras algún parcial sigue abierto. Se declara definitiva cuando ambos exámenes tienen notas registradas.'}
          </p>
          {missingPartial && (
            <Button asChild variant="outline" size="sm">
              <Link to="/import">Importar parcial</Link>
            </Button>
          )}
        </div>
      )}
      <FinalOverviewKpis
        classId={classId}
        course={course}
        academicRiskCount={academicRiskCount}
        academicNoDataCount={academicNoDataCount}
        finalKnownCount={finalKnownCount}
        missingPartial={missingPartial}
        attendanceRiskCount={attendanceRiskCount}
        hasAttendance={hasAttendance}
      />
      <FinalOverviewCharts
        classId={classId}
        distribution={distribution}
        outcomeData={outcomeData}
        finalKnownCount={finalKnownCount}
        totalCount={course.class.student_count}
        missingPartial={missingPartial}
      />
      <FinalComparisonChart classId={classId} comparison={comparison} />
      <AttentionList
        title="Prioridad de atención"
        note={note || undefined}
        items={attention}
        emptyText={emptyText}
        emptyAction={
          finalKnownCount === 0 || !hasAttendance ? (
            <Button asChild variant="outline" size="sm">
              <Link to="/import">Importar archivos</Link>
            </Button>
          ) : undefined
        }
        showAcademic={finalKnownCount > 0}
        showAttendance={hasAttendance}
        onOpen={(carnet) =>
          navigate(studentPath(classId, carnet, { partial: 'final' }))
        }
      />
      <FinalOverviewFooter classId={classId} />
    </div>
  );
}
