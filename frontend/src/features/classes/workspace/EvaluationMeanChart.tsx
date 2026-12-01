import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ErrorBar,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import type { EvaluationDistribution } from '@/features/classes/lib/evaluationDistribution';
import { fmtPercent } from '@/shared/lib/format';

import { DistributionStateBadge } from './DistributionStateBadge';
import {
  buildMeanChartData,
  type MeanChartDatum,
} from './meanChartData';

export function EvaluationMeanChart({
  rows,
  onOpenEvaluation,
  provisional = false,
}: {
  rows: EvaluationDistribution[];
  onOpenEvaluation: (row: EvaluationDistribution) => void;
  provisional?: boolean;
}) {
  const data = useMemo(
    () => buildMeanChartData(rows, { provisional }),
    [rows, provisional],
  );
  const labels = useMemo(
    () => new Map(data.map((datum) => [datum.id, datum.label])),
    [data],
  );

  if (data.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
        No hay evaluaciones con promedio y máximo conocido.
      </div>
    );
  }

  const openEvaluation = (entry: unknown) => {
    const datum = (entry as { payload?: MeanChartDatum } | undefined)?.payload;
    if (datum) {
      onOpenEvaluation(datum.row);
    }
  };

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-3.5 rounded-sm bg-indigo-500" />
          Promedio
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 border-l-2 border-slate-900" />
          ±1 DE
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-3.5 rounded-sm bg-sky-500" />
          Examen
        </span>
        <span>⚠ Todos en 0</span>
        <span>Sin bigote: valor único</span>
        {provisional && (
          <span className="font-semibold text-amber-700">
            * Máximo inferido · grupo provisional
          </span>
        )}
      </div>

      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 16, left: 0, bottom: 24 }}
            barCategoryGap="24%"
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="id"
              tick={{ fontSize: 11 }}
              interval={0}
              angle={-20}
              dy={8}
              height={62}
              tickFormatter={(value) =>
                labels.get(String(value)) ?? String(value)
              }
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tick={{ fontSize: 11 }}
              tickFormatter={(value) => `${value}%`}
            />
            <Tooltip
              content={<EvaluationMeanTooltip provisional={provisional} />}
              cursor={{ fill: '#eef2ff', opacity: 0.55 }}
            />
            <Bar
              dataKey="mean"
              name="Promedio"
              fill="#6366f1"
              radius={[4, 4, 0, 0]}
              cursor="pointer"
              onClick={openEvaluation}
              isAnimationActive={false}
            >
              {data.map((datum) => (
                <Cell
                  key={datum.id}
                  fill={datum.row.kind === 'exam' ? '#0ea5e9' : '#6366f1'}
                />
              ))}
              <ErrorBar
                dataKey="errorRange"
                width={6}
                stroke="#0f172a"
                strokeWidth={1.5}
                isAnimationActive={false}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
        La barra es el promedio; el bigote, ±1 desviación estándar de las notas
        válidas. El 100% es el máximo de cada evaluación. No es un intervalo de
        confianza. El bigote se recorta visualmente a 0–100; el tooltip muestra
        el rango real. Las barras en 0 marcadas con ⚠ requieren revisar la
        fuente.
      </p>
    </div>
  );
}

function EvaluationMeanTooltip({
  active,
  payload,
  provisional = false,
}: {
  active?: boolean;
  payload?: Array<{ payload: MeanChartDatum }>;
  provisional?: boolean;
}) {
  if (!active || !payload?.length) return null;

  const datum = payload[0].payload;
  const row = datum.row;
  const diagnostics = row.diagnostics;
  const lower = datum.mean - datum.sd;
  const upper = datum.mean + datum.sd;
  const clipped = lower < 0 || upper > 100;
  const stateNote =
    row.state === 'all_zero'
      ? 'Todos los resultados numéricos están en 0. Puede ser una evaluación realizada con 0, no realizada o una importación incompleta; revisá la fuente.'
      : row.state === 'single_value'
        ? 'Todos los resultados numéricos son iguales; no hay variación.'
        : null;

  return (
    <div className="w-72 max-w-[90vw] rounded-lg border border-slate-200 bg-white p-3 text-left text-xs font-normal text-slate-600 shadow-xl">
      <div className="break-words font-semibold leading-snug text-slate-800">
        {row.name}
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        {row.kind === 'exam' && (
          <span className="rounded-full bg-sky-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-700">
            Examen
          </span>
        )}
        <DistributionStateBadge state={row.state} />
        {row.maxConfidence === 'inferred' && (
          <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700">
            * Máx. inferido
          </span>
        )}
        {provisional && (
          <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700">
            Provisional
          </span>
        )}
      </div>

      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="text-slate-500">Promedio</dt>
        <dd className="text-right font-mono font-semibold text-slate-800">
          {fmtPercent(datum.mean, 1)}
        </dd>
        <dt className="text-slate-500">±1 DE</dt>
        <dd className="text-right font-mono text-slate-700">
          {fmtPercent(datum.sd, 1)}{' '}
          <span className="text-slate-500">
            ({fmtPercent(lower, 1)} – {fmtPercent(upper, 1)})
          </span>
        </dd>
        <dt className="text-slate-500">Mediana</dt>
        <dd className="text-right font-mono text-slate-700">
          {fmtPercent(row.medianPct, 1)}
        </dd>
        <dt className="text-slate-500">Notas</dt>
        <dd className="text-right font-mono text-slate-700">
          {row.diagnostics.validCount}/{row.diagnostics.observedCount} con nota
        </dd>
        {diagnostics.labelCount > 0 && (
          <>
            <dt className="text-slate-500">Etiquetas</dt>
            <dd className="text-right font-mono text-slate-700">
              {diagnostics.labelCount}
            </dd>
          </>
        )}
        {diagnostics.withdrawnCount > 0 && (
          <>
            <dt className="text-slate-500">RM</dt>
            <dd className="text-right font-mono text-slate-700">
              {diagnostics.withdrawnCount}
            </dd>
          </>
        )}
        {diagnostics.missingCount > 0 && (
          <>
            <dt className="text-slate-500">Sin nota</dt>
            <dd className="text-right font-mono text-slate-700">
              {diagnostics.missingCount}
            </dd>
          </>
        )}
        {diagnostics.anomalyCount > 0 && (
          <>
            <dt className="text-slate-500">Anomalías</dt>
            <dd className="text-right font-mono text-amber-700">
              {diagnostics.anomalyCount}
            </dd>
          </>
        )}
      </dl>

      {clipped && (
        <p className="mt-2 border-t border-slate-100 pt-1.5 text-[10px] leading-relaxed text-slate-500">
          El bigote visual se recorta a 0–100; el rango real es{' '}
          {fmtPercent(lower, 1)} – {fmtPercent(upper, 1)}.
        </p>
      )}

      {stateNote && (
        <p className="mt-2 border-t border-slate-100 pt-1.5 text-[10px] leading-relaxed text-amber-700">
          {stateNote}
        </p>
      )}
    </div>
  );
}
