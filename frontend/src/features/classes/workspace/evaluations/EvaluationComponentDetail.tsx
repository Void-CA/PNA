import { Card, CardContent } from '@/shared/ui/card';
import { DistributionStateBadge } from '@/features/classes/workspace/DistributionStateBadge';
import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';
import type { EvaluationDistribution } from '@/features/classes/lib/evaluationDistribution';

import { EvaluationDistributionCard } from './EvaluationDistributionCard';
import type {
  EvaluationHistogramBin,
  EvaluationLabelCount,
} from './useEvaluationData';

export function EvaluationComponentDetail({
  distribution,
  histogram,
  labelBreakdown,
}: {
  distribution: EvaluationDistribution;
  histogram: EvaluationHistogramBin[];
  labelBreakdown: EvaluationLabelCount[];
}) {
  const diagnostics = distribution.diagnostics;
  const hasStats = distribution.meanPct !== null;
  const hasNumericResponses = diagnostics.numericCount > 0;
  const hasLabels = diagnostics.labelCount > 0;
  const labelTotal = labelBreakdown.reduce(
    (sum, entry) => sum + entry.count,
    0,
  );

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="p-[var(--card-pad)]">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold text-slate-900">
              Resumen del componente
            </h3>
            <DistributionStateBadge
              state={distribution.state}
              role={distribution.role}
            />
            {distribution.weightPercent !== null && (
              <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                Peso {fmtPercent(distribution.weightPercent, 0)}
              </span>
            )}
            {distribution.maxConfidence === 'inferred' && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                * Máximo inferido
              </span>
            )}
          </div>

          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            La CEC no se interpreta como evaluación académica de estudiantes:
            no tiene aprobación, ranking ni comparación de dificultad. Se
            muestran sus respuestas numéricas y sus etiquetas.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric
              label="Respuestas numéricas"
              value={`${diagnostics.numericCount}/${diagnostics.observedCount}`}
            />
            {diagnostics.numericCount !== diagnostics.validCount && (
              <Metric
                label="Normalizables"
                value={`${diagnostics.validCount}/${diagnostics.observedCount}`}
              />
            )}
            <Metric
              label="Etiquetas"
              value={fmtNumber(diagnostics.labelCount, 0)}
            />
            <Metric
              label="Retirados (RM)"
              value={fmtNumber(diagnostics.withdrawnCount, 0)}
            />
            <Metric
              label="Sin nota"
              value={fmtNumber(diagnostics.missingCount, 0)}
            />
            {hasStats && (
              <>
                <Metric
                  label="Media numérica"
                  value={fmtPercent(distribution.meanPct, 1)}
                />
                <Metric
                  label="Mediana numérica"
                  value={fmtPercent(distribution.medianPct, 1)}
                />
              </>
            )}
            <Metric label="Máximo" value={fmtScore(distribution.maxScore)} />
            {diagnostics.anomalyCount > 0 && (
              <Metric
                label="Fuera de rango"
                value={fmtNumber(diagnostics.anomalyCount, 0)}
              />
            )}
          </div>
        </CardContent>
      </Card>

      {distribution.state === 'all_zero' && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
          Todos los resultados numéricos están en 0. Puede ser un componente
          respondido con 0, no respondido o una importación incompleta; revisá
          la fuente antes de interpretar.
        </p>
      )}

      {hasNumericResponses && !hasStats && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
          Hay respuestas numéricas, pero no hay un máximo confiable o quedaron
          fuera de rango. No se calculan porcentajes ni una distribución.
        </p>
      )}

      {hasStats && distribution.state === 'single_value' && (
        <p className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] leading-relaxed text-sky-800">
          Todas las respuestas numéricas son iguales: no hay dispersión que
          analizar.
        </p>
      )}

      {hasStats && histogram.length > 0 && (
        <EvaluationDistributionCard
          distribution={histogram}
          maxScore={distribution.maxScore}
          state={distribution.state}
          maxConfidence={distribution.maxConfidence}
          diagnostics={diagnostics}
          title="Distribución de respuestas numéricas"
          description="Respuestas numéricas del componente, en % del máximo."
        />
      )}

      {hasLabels && labelBreakdown.length > 0 && (
        <Card>
          <CardContent className="p-[var(--card-pad)]">
            <h3 className="font-bold text-slate-900">Desglose de etiquetas</h3>
            <p className="mt-1 text-xs text-slate-500">
              Frecuencia de cada etiqueta registrada en el componente.
            </p>
            <div className="mt-4 space-y-3">
              {labelBreakdown.map((entry) => {
                const pct =
                  labelTotal > 0 ? (entry.count / labelTotal) * 100 : 0;
                return (
                  <div key={entry.label}>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-semibold text-slate-700">
                        {entry.label}
                      </span>
                      <span className="font-mono text-slate-500">
                        {entry.count} · {fmtPercent(pct, 1)}
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-sky-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {!hasStats && labelBreakdown.length > 0 && (
        <p className="text-xs text-slate-500">
          Componente solo de etiquetas: no hay una distribución numérica que
          normalizar.
        </p>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </div>
      <div className="mt-0.5 font-mono text-sm font-semibold text-slate-800">
        {value}
      </div>
    </div>
  );
}
