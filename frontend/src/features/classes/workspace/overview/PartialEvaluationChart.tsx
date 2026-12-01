import { CollapsibleAlert } from '@/shared/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import type { EvaluationDistribution } from '@/features/classes/lib/evaluationDistribution';

import { EvaluationMeanChart } from '../EvaluationMeanChart';
import { isMeanChartable } from '../meanChartData';

export function PartialEvaluationChart({
  data,
  onOpenEvaluation,
}: {
  data: EvaluationDistribution[];
  onOpenEvaluation: (datum: EvaluationDistribution) => void;
}) {
  const mainChart = data
    .filter((row) => row.maxConfidence !== 'inferred')
    .filter(isMeanChartable);
  const inferredChart = data
    .filter((row) => row.maxConfidence === 'inferred')
    .filter(isMeanChartable);
  const allZeroChart = mainChart.filter((row) => row.state === 'all_zero');

  return (
    <Card>
      <CardHeader>
        <CardTitle>Promedio y dispersión por evaluación</CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        <EvaluationMeanChart
          rows={mainChart}
          onOpenEvaluation={onOpenEvaluation}
        />

        {allZeroChart.length > 0 && (
          <CollapsibleAlert
            compact
            title={
              allZeroChart.length === 1
                ? 'Una evaluación tiene todos los puntajes en 0'
                : `${allZeroChart.length} evaluaciones tienen todos los puntajes en 0`
            }
          >
            <div className="space-y-0.5">
              {allZeroChart.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => onOpenEvaluation(row)}
                  className="block text-left text-amber-800 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50"
                >
                  ⚠ {row.name}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-amber-700">
              Puede ser una evaluación realizada con resultados 0, una
              evaluación no realizada o una importación incompleta. Revisá la
              fuente antes de interpretarla.
            </p>
          </CollapsibleAlert>
        )}

        {inferredChart.length > 0 && (
          <section className="border-t border-slate-100 pt-4">
            <div className="mb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Máximos inferidos
              </h3>
              <p className="text-xs text-slate-500">
                Grupo provisional separado. El máximo depende del mejor puntaje
                observado, no de una propiedad conocida del instrumento.
              </p>
            </div>
            <EvaluationMeanChart
              rows={inferredChart}
              onOpenEvaluation={onOpenEvaluation}
              provisional
            />
          </section>
        )}
      </CardContent>
    </Card>
  );
}
