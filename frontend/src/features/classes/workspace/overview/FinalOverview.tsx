import { useNavigate } from 'react-router-dom';

import { Badge } from '@/shared/ui/badge';
import { studentPath } from '@/features/classes/lib/paths';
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
    attendanceRiskCount,
    hasAttendance,
    attention,
  } = useFinalOverviewData(course);

  return (
    <div className="space-y-6">
      {!course.class.finals_are_definitive && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <Badge variant="warning">Resultados provisionales</Badge>
          <p className="text-xs leading-relaxed">
            La nota final se calcula mientras algún parcial sigue abierto. Ciérralos
            en «Plan del parcial» para declararla definitiva.
          </p>
        </div>
      )}
      <FinalOverviewKpis
        classId={classId}
        course={course}
        academicRiskCount={academicRiskCount}
        attendanceRiskCount={attendanceRiskCount}
        hasAttendance={hasAttendance}
      />
      <FinalOverviewCharts
        classId={classId}
        distribution={distribution}
        outcomeData={outcomeData}
      />
      <FinalComparisonChart classId={classId} comparison={comparison} />
      <AttentionList
        title="Prioridad de atención"
        items={attention}
        emptyText="Sin estudiantes en riesgo académico o de asistencia."
        onOpen={(carnet) =>
          navigate(studentPath(classId, carnet, { partial: 'final' }))
        }
      />
      <FinalOverviewFooter classId={classId} />
    </div>
  );
}
