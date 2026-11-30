import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { studentPath } from '@/features/classes/lib/paths';
import { EvaluationComparisonCard } from './EvaluationComparisonCard';
import { EvaluationDistributionCard } from './EvaluationDistributionCard';
import { EvaluationHeader } from './EvaluationHeader';
import { EvaluationKpiGrid } from './EvaluationKpiGrid';
import { EvaluationNotFound } from './EvaluationNotFound';
import { EvaluationRankingTable } from './EvaluationRankingTable';
import { useEvaluationData } from './useEvaluationData';
import { useEvaluationExport } from './useEvaluationExport';

export function EvaluationPage() {
  const { evaluationId = '' } = useParams();
  const { course, classId, selectedPartial } = useClassData();
  const navigate = useNavigate();
  const location = useLocation();

  const {
    ordinal,
    partial,
    evaluation,
    rows,
    average,
    medianValue,
    deviation,
    delivery,
    passRate,
    distribution,
  } = useEvaluationData(course, selectedPartial, evaluationId);
  const { exportCsv, exportPdf } = useEvaluationExport(
    course,
    ordinal,
    evaluation?.id ?? null,
  );

  if (!course || !partial || !evaluation) {
    return (
      <EvaluationNotFound
        onBack={() => navigate(`/classes/${classId}/evaluations`)}
      />
    );
  }

  return (
    <div>
      <EvaluationHeader
        course={course}
        evaluation={evaluation}
        ordinal={ordinal}
        classId={classId}
        locationSearch={location.search}
        onBack={() => navigate(`/classes/${classId}/evaluations?partial=${ordinal}`)}
        onExportCsv={exportCsv}
        onExportPdf={exportPdf}
      />

      <EvaluationKpiGrid
        average={average}
        medianValue={medianValue}
        delivery={delivery}
        passRate={passRate}
        deviation={deviation}
      />

      <div className="grid gap-5 xl:grid-cols-3">
        <EvaluationDistributionCard
          distribution={distribution}
          maxScore={evaluation.max_score}
        />
        <EvaluationComparisonCard
          classId={classId}
          ordinal={ordinal}
          partial={partial}
          evaluation={evaluation}
          average={average}
          passRate={passRate}
          rows={rows}
        />
      </div>

      <EvaluationRankingTable
        rows={rows}
        onOpen={(carnet) =>
          navigate(studentPath(classId, carnet, { partial: ordinal }))
        }
      />
    </div>
  );
}
