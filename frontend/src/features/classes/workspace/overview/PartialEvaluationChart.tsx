import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import type { EvaluationDistribution } from '@/features/classes/lib/evaluationDistribution';
import { fmtNumber, fmtPercent } from '@/shared/lib/format';

import { DistributionStateBadge } from '../DistributionStateBadge';
import { EvaluationMeanChart } from '../EvaluationMeanChart';
import { isMeanChartable } from '../meanChartData';

export function PartialEvaluationChart({
  data,
  onOpenEvaluation,
}: {
  data: EvaluationDistribution[];
  onOpenEvaluation: (datum: EvaluationDistribution) => void;
}) {
  const instruments = data.filter((row) => row.role === 'instrument');
  const main = instruments.filter((row) => row.maxConfidence !== 'inferred');
  const inferred = instruments.filter(
    (row) => row.maxConfidence === 'inferred',
  );
  const components = data.filter((row) => row.role === 'component');

  const mainChart = main.filter(isMeanChartable);
  const mainStates = main.filter((row) => !isMeanChartable(row));
  const inferredChart = inferred.filter(isMeanChartable);
  const inferredStates = inferred.filter((row) => !isMeanChartable(row));
  const allZeroChart = mainChart.filter((row) => row.state === 'all_zero');

  return (
    <Card>
      <CardHeader>
        <CardTitle>Promedio y dispersión por evaluación</CardTitle>
        <p className="text-xs text-slate-500">
          La barra es el promedio; el bigote, ±1 desviación estándar de las
          notas válidas. La escala es el porcentaje del máximo de cada
          evaluación. La CEC se muestra aparte, fuera de la comparación
          académica. Haz clic en una evaluación para abrir su detalle.
        </p>
      </CardHeader>

      <CardContent className="space-y-4">
        <EvaluationMeanChart
          rows={mainChart}
          onOpenEvaluation={onOpenEvaluation}
        />

        {allZeroChart.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <p className="font-semibold">
              Evaluaciones con todos los puntajes en 0
            </p>
            <div className="mt-1 space-y-0.5">
              {allZeroChart.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => onOpenEvaluation(row)}
                  className="block text-left underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50"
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
          </div>
        )}

        <StateList
          title="Estados sin barra"
          note="Evaluaciones sin promedio normalizado. No se dibuja una barra para no inventar una media."
          rows={mainStates}
          onOpenEvaluation={onOpenEvaluation}
        />

        {inferred.length > 0 && (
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
            <StateList
              title="Estados provisionales"
              note="Evaluaciones con máximo inferido que tampoco producen una barra."
              rows={inferredStates}
              onOpenEvaluation={onOpenEvaluation}
            />
          </section>
        )}

        <CecSection
          rows={components}
          onOpenEvaluation={onOpenEvaluation}
        />
      </CardContent>
    </Card>
  );
}

function StateList({
  title,
  note,
  rows,
  onOpenEvaluation,
}: {
  title: string;
  note: string;
  rows: EvaluationDistribution[];
  onOpenEvaluation: (datum: EvaluationDistribution) => void;
}) {
  if (rows.length === 0) return null;

  return (
    <section className="border-t border-slate-100 pt-4">
      <div className="mb-2">
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500">{note}</p>
      </div>

      <div className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200">
        {rows.map((row) => (
          <button
            key={row.id}
            type="button"
            onClick={() => onOpenEvaluation(row)}
            className="flex w-full flex-col gap-1.5 px-3 py-2.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500/40"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-800">
                {row.name}
              </span>
              {row.kind === 'exam' && (
                <span className="rounded-full bg-sky-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-700">
                  Examen
                </span>
              )}
              <DistributionStateBadge state={row.state} />
            </div>
            <p className="text-xs leading-relaxed text-slate-500">
              {stateDescription(row)}
            </p>
            <Counts row={row} />
          </button>
        ))}
      </div>
    </section>
  );
}

function CecSection({
  rows,
  onOpenEvaluation,
}: {
  rows: EvaluationDistribution[];
  onOpenEvaluation: (datum: EvaluationDistribution) => void;
}) {
  if (rows.length === 0) return null;

  return (
    <section className="border-t border-slate-100 pt-4">
      <div className="mb-2">
        <h3 className="text-sm font-bold text-slate-900">
          Evaluación docente (CEC)
        </h3>
        <p className="text-xs text-slate-500">
          Componente con semántica propia. No comparte la escala ni la
          comparación de los instrumentos académicos.
        </p>
      </div>

      <div className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-sky-200 bg-sky-50/40">
        {rows.map((row) => {
          const diagnostics = row.diagnostics;
          const numericPart =
            row.meanPct === null
              ? null
              : `Media ${fmtPercent(row.meanPct, 1)} · Mediana ${fmtPercent(
                  row.medianPct,
                  1,
                )}`;

          return (
            <button
              key={row.id}
              type="button"
              onClick={() => onOpenEvaluation(row)}
              className="flex w-full flex-col gap-1.5 px-3 py-2.5 text-left transition-colors hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500/40"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-800">
                  {row.name}
                </span>
                <DistributionStateBadge state={row.state} />
                {row.weightPercent !== null && (
                  <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[9px] font-semibold text-sky-700">
                    Peso {fmtPercent(row.weightPercent, 0)}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
                <span>
                  {diagnostics.validCount}/{diagnostics.observedCount} numéricas
                </span>
                {diagnostics.labelCount > 0 && (
                  <span>{diagnostics.labelCount} etiquetas</span>
                )}
                {diagnostics.withdrawnCount > 0 && (
                  <span>{diagnostics.withdrawnCount} RM</span>
                )}
                {diagnostics.missingCount > 0 && (
                  <span>{diagnostics.missingCount} sin nota</span>
                )}
                {diagnostics.anomalyCount > 0 && (
                  <span className="text-amber-700">
                    {diagnostics.anomalyCount} anomalías
                  </span>
                )}
                {numericPart && <span>{numericPart}</span>}
              </div>

              {row.meanPct === null && diagnostics.labelCount > 0 && (
                <p className="text-[10px] text-sky-700">
                  Componente de etiquetas: no se dibuja un histograma numérico.
                </p>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Counts({ row }: { row: EvaluationDistribution }) {
  const diagnostics = row.diagnostics;

  return (
    <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-500">
      <span className="rounded-full bg-slate-100 px-2 py-0.5">
        {diagnostics.validCount} válidas
      </span>
      {diagnostics.labelCount > 0 && (
        <span className="rounded-full bg-slate-100 px-2 py-0.5">
          {diagnostics.labelCount} etiquetas
        </span>
      )}
      {diagnostics.withdrawnCount > 0 && (
        <span className="rounded-full bg-slate-100 px-2 py-0.5">
          {diagnostics.withdrawnCount} RM
        </span>
      )}
      {diagnostics.missingCount > 0 && (
        <span className="rounded-full bg-slate-100 px-2 py-0.5">
          {diagnostics.missingCount} sin nota
        </span>
      )}
      {diagnostics.anomalyCount > 0 && (
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-700">
          {diagnostics.anomalyCount} anomalías
        </span>
      )}
      <span className="rounded-full bg-slate-100 px-2 py-0.5">
        {fmtNumber(diagnostics.numericCount, 0)} numéricas
      </span>
    </div>
  );
}

function stateDescription(row: EvaluationDistribution): string {
  const diagnostics = row.diagnostics;

  switch (row.state) {
    case 'max_unknown':
      return 'No hay un máximo confiable para normalizar; no se construye una barra.';
    case 'insufficient':
      return `Solo hay ${diagnostics.validCount} notas válidas; el mínimo del overview es 10.`;
    case 'no_numeric_data':
      return 'No hay notas numéricas. No se afirma que la evaluación no se haya aplicado; revisá etiquetas, retiros o faltantes.';
    default:
      return 'Estado informativo sin barra.';
  }
}
