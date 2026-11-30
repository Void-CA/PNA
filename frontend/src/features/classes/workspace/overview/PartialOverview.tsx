import { useNavigate } from 'react-router-dom';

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
    attendanceRiskCount,
    attention,
  } = usePartialOverviewData(course, analysis, attendance, ordinal);

  const openEvaluation = (datum: EvaluationAverageDatum) => {
    navigate(evaluationPath(classId, datum.id, { partial: ordinal }));
  };

  return (
    <div className="space-y-6">
      <PartialOverviewKpis
        classId={classId}
        ordinal={ordinal}
        analysis={analysis}
        attendance={attendance}
        risks={risks}
        academicRiskCount={academicRiskCount}
        attendanceRiskCount={attendanceRiskCount}
        applied={applied}
      />
      <PartialOverviewCharts
        classId={classId}
        ordinal={ordinal}
        distribution={distribution}
        riskData={riskData}
      />
      <PartialEvaluationChart
        data={evaluationData}
        onOpenEvaluation={openEvaluation}
      />
      <AttentionList
        title="Atención académica y de asistencia"
        items={attention}
        emptyText="Sin estudiantes en riesgo académico o de asistencia."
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
