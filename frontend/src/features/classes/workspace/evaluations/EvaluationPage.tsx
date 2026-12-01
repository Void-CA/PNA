import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { studentPath } from '@/features/classes/lib/paths';
import { CollapsibleAlert } from '@/shared/ui/alert';
import { EvaluationComponentDetail } from './EvaluationComponentDetail';
import { EvaluationDistributionCard } from './EvaluationDistributionCard';
import { EvaluationHeader } from './EvaluationHeader';
import { EvaluationInsightCard } from './EvaluationInsightCard';
import { EvaluationKpiGrid } from './EvaluationKpiGrid';
import { EvaluationNotFound } from './EvaluationNotFound';
import { EvaluationRankingTable } from './EvaluationRankingTable';
import { useEvaluationData } from './useEvaluationData';
import { useEvaluationExport } from './useEvaluationExport';

export function EvaluationPage() {
  const { evaluationId = '' } = useParams();
  const { course, classId, selectedPartial, detail } = useClassData();
  const navigate = useNavigate();
  const location = useLocation();

  const analytics =
    selectedPartial === 1
      ? (detail?.analytics?.partial1 ?? null)
      : selectedPartial === 2
        ? (detail?.analytics?.partial2 ?? null)
        : null;

  const {
    ordinal,
    partial,
    evaluation,
    distribution,
    rows,
    histogram,
    labelBreakdown,
    validCount,
    observedCount,
    dataCoverage,
    isComponent,
  } = useEvaluationData(
    course,
    selectedPartial,
    evaluationId,
    analytics,
  );
  const { exportCsv, exportPdf } = useEvaluationExport(
    course,
    ordinal,
    evaluation?.id ?? null,
    distribution,
  );

  if (!course || !partial || !evaluation || !distribution) {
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
        role={distribution.role}
        state={distribution.state}
        maxConfidence={distribution.maxConfidence}
        onBack={() => navigate(`/classes/${classId}/evaluations?partial=${ordinal}`)}
        onExportCsv={exportCsv}
        onExportPdf={exportPdf}
      />

      {isComponent ? (
        <EvaluationComponentDetail
          distribution={distribution}
          histogram={histogram}
          labelBreakdown={labelBreakdown}
        />
      ) : (
        <>
          {distribution.state === 'all_zero' && (
            <CollapsibleAlert
              compact
              className="mb-5"
              title="Evaluación con todos los puntajes en 0"
            >
              Todos los resultados numéricos están en 0. Puede ser una
              evaluación realizada con resultados 0, una evaluación no
              realizada o una importación incompleta. Revisá la fuente antes
              de interpretar el promedio, la distribución o el ranking.
            </CollapsibleAlert>
          )}

          <EvaluationKpiGrid
            meanPct={distribution.meanPct}
            medianPct={distribution.medianPct}
            deviationPct={distribution.deviationPct}
            validCount={validCount}
            observedCount={observedCount}
            dataCoverage={dataCoverage}
          />

          <div className="grid gap-5 xl:grid-cols-3">
            <EvaluationDistributionCard
              distribution={histogram}
              maxScore={distribution.maxScore}
              state={distribution.state}
              maxConfidence={distribution.maxConfidence}
              diagnostics={distribution.diagnostics}
            />
            <EvaluationInsightCard
              state={distribution.state}
              meanPct={distribution.meanPct}
              medianPct={distribution.medianPct}
              deviationPct={distribution.deviationPct}
              validCount={validCount}
              observedCount={observedCount}
              dataCoverage={dataCoverage}
              anomalyCount={distribution.diagnostics.anomalyCount}
            />
          </div>

          <EvaluationRankingTable
            rows={rows}
            state={distribution.state}
            maxConfidence={distribution.maxConfidence}
            onOpen={(carnet) =>
              navigate(studentPath(classId, carnet, { partial: ordinal }))
            }
          />
        </>
      )}
    </div>
  );
}
