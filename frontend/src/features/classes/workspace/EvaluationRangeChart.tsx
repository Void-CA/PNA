import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/shared/ui/tooltip';
import type { EvaluationChartDatum } from '@/features/classes/lib/evaluationChartData';

const GRID_TICKS = [50] as const;
const AXIS_TICKS = [0, 50, 100] as const;

export function EvaluationRangeChart({
  data,
  onOpenEvaluation,
}: {
  data: EvaluationChartDatum[];
  onOpenEvaluation: (datum: EvaluationChartDatum) => void;
}) {
  if (data.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500">
        Todavía no hay evaluaciones aplicadas en este parcial.
      </div>
    );
  }

  const hasInferred = data.some((datum) => datum.maxInferido);
  const hasUnknown = data.some((datum) => datum.maxDesconocido);

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 px-2 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-6 rounded-full bg-indigo-500" />
          Promedio
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-6 rounded-full border border-indigo-300/80 bg-indigo-100" />
          Mín–máx observado
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 border-l border-dashed border-slate-400" />
          Máx. posible (100%)
        </span>
      </div>

      <div className="space-y-0.5">
        {data.map((datum) => (
          <EvaluationRow
            key={datum.id}
            datum={datum}
            onOpen={() => onOpenEvaluation(datum)}
          />
        ))}
      </div>

      <ChartAxis />

      {(hasInferred || hasUnknown) && (
        <div className="mt-2 space-y-0.5 px-2 text-[10px] text-slate-400">
          {hasInferred && (
            <p>* El máximo se infirió del mejor puntaje observado.</p>
          )}
          {hasUnknown && (
            <p>
              Las evaluaciones sin máximo posible no se pueden normalizar; se
              muestran sin marcas.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function EvaluationRow({
  datum,
  onOpen,
}: {
  datum: EvaluationChartDatum;
  onOpen: () => void;
}) {
  const exam = datum.kind === 'exam';
  const band =
    datum.minimoPct !== null && datum.maximoObservadoPct !== null
      ? {
          left: Math.min(datum.minimoPct, datum.maximoObservadoPct),
          width: Math.abs(
            datum.maximoObservadoPct - datum.minimoPct,
          ),
        }
      : null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={onOpen}
          aria-label={rowAriaLabel(datum)}
          className={cn(
            'group flex w-full flex-col gap-1.5 rounded-lg px-2 py-2 text-left transition-colors sm:flex-row sm:items-center sm:gap-3',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1',
            exam
              ? 'hover:bg-sky-50/70 focus-visible:ring-sky-500/40'
              : 'hover:bg-indigo-50/60 focus-visible:ring-indigo-500/40',
          )}
        >
          <span className="flex w-full min-w-0 items-center gap-1 sm:w-56 sm:shrink-0">
            <span
              className={cn(
                'truncate text-xs font-medium',
                exam ? 'text-sky-800' : 'text-slate-700',
                'group-hover:text-slate-900',
              )}
            >
              {datum.fullName}
            </span>
            {datum.maxInferido && (
              <span className="shrink-0 text-amber-500" aria-hidden="true">
                *
              </span>
            )}
            {exam && (
              <span className="inline-flex shrink-0 rounded-full bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-700">
                Examen
              </span>
            )}
            <span
              className={cn(
                'ml-auto shrink-0 text-right font-mono text-xs font-semibold sm:hidden',
                exam ? 'text-sky-700' : 'text-slate-700',
              )}
            >
              {fmtPercent(datum.promedioPct, 1)}
            </span>
          </span>

          <span
            className="relative h-6 w-full rounded-md bg-slate-100 sm:w-auto sm:flex-1"
            aria-hidden="true"
          >
            {datum.maxDesconocido ? (
              <span className="absolute inset-0 flex items-center justify-center px-2 text-center text-[10px] leading-tight text-slate-400">
                Máximo posible no disponible
              </span>
            ) : (
              <>
                {GRID_TICKS.map((tick) => (
                  <span
                    key={tick}
                    className="absolute inset-y-0 border-l border-slate-200/70"
                    style={{ left: `${tick}%` }}
                  />
                ))}

                {band && (
                  <span
                    className={cn(
                      'absolute top-1/2 h-5 -translate-y-1/2 rounded-full border',
                      exam
                        ? 'border-sky-300/80 bg-sky-100 group-hover:bg-sky-200/70'
                        : 'border-indigo-300/80 bg-indigo-100 group-hover:bg-indigo-200/70',
                    )}
                    style={{
                      left: `${band.left}%`,
                      width: `${band.width}%`,
                      minWidth: '2px',
                    }}
                  />
                )}

                {datum.promedioPct !== null && (
                  <span
                    className={cn(
                      'absolute top-1/2 h-2 -translate-y-1/2 rounded-full',
                      exam
                        ? 'bg-sky-500 group-hover:bg-sky-600'
                        : 'bg-indigo-500 group-hover:bg-indigo-600',
                    )}
                    style={{
                      left: '0%',
                      width: `${datum.promedioPct}%`,
                      minWidth: '2px',
                    }}
                  />
                )}

                <span className="absolute inset-y-0 right-0 z-10 border-l border-dashed border-slate-400/80" />
              </>
            )}
          </span>

          <span className="hidden w-14 shrink-0 flex-col items-end text-right sm:flex">
            <span
              className={cn(
                'font-mono text-xs font-semibold',
                exam ? 'text-sky-700' : 'text-slate-700',
              )}
            >
              {fmtPercent(datum.promedioPct, 1)}
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              {datum.brechaPct === null
                ? '—'
                : datum.brechaPct > 0
                  ? `−${fmtPercent(datum.brechaPct, 1)}`
                  : fmtPercent(0, 1)}
            </span>
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent
        side="top"
        align="center"
        className="w-72 max-w-[90vw] border border-slate-200 bg-white p-3 text-left text-xs font-normal text-slate-600 shadow-xl"
      >
        <EvaluationTooltipContent datum={datum} />
      </TooltipContent>
    </Tooltip>
  );
}

function EvaluationTooltipContent({ datum }: { datum: EvaluationChartDatum }) {
  const maxLabel = datum.maximo === null ? '—' : fmtScore(datum.maximo);
  const rangeLabel =
    datum.minimo !== null && datum.maximoObservado !== null
      ? `${fmtNumber(datum.minimo, 2)} – ${fmtNumber(datum.maximoObservado, 2)}`
      : '—';

  return (
    <>
      <div className="break-words font-semibold leading-snug text-slate-800">
        {datum.fullName}
      </div>
      {datum.kind === 'exam' && (
        <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-700">
          Examen
        </div>
      )}

      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="text-slate-500">Promedio</dt>
        <dd className="text-right font-mono font-semibold text-slate-800">
          {fmtNumber(datum.promedio, 2)} / {maxLabel}{' '}
          <span className="font-normal text-slate-500">
            ({fmtPercent(datum.promedioPct, 1)})
          </span>
        </dd>

        <dt className="text-slate-500">Mín–máx observado</dt>
        <dd className="text-right font-mono text-slate-700">{rangeLabel}</dd>

        <dt className="text-slate-500">Máx. posible</dt>
        <dd className="text-right font-mono text-slate-700">{maxLabel}</dd>

        <dt className="text-slate-500">Brecha al máximo</dt>
        <dd className="text-right font-mono text-slate-700">
          {fmtNumber(datum.brecha, 2)} pts{' '}
          <span className="text-slate-500">
            ({fmtPercent(datum.brechaPct, 1)})
          </span>
        </dd>

        <dt className="text-slate-500">Entregas</dt>
        <dd className="text-right font-mono text-slate-700">
          {datum.evaluados}
        </dd>

        <dt className="text-slate-500">Sin nota</dt>
        <dd className="text-right font-mono text-slate-700">{datum.sinNota}</dd>

        {datum.peso !== null && (
          <>
            <dt className="text-slate-500">Peso</dt>
            <dd className="text-right font-mono text-slate-700">
              {fmtPercent(datum.peso, 1)}
            </dd>
          </>
        )}
      </dl>

      {datum.maxInferido && (
        <p className="mt-2 border-t border-slate-100 pt-1.5 text-[10px] text-amber-700">
          Máximo inferido del mejor puntaje observado.
        </p>
      )}
      {datum.maxDesconocido && (
        <p className="mt-2 border-t border-slate-100 pt-1.5 text-[10px] text-amber-700">
          Máximo posible no disponible; no se puede calcular el porcentaje.
        </p>
      )}
    </>
  );
}

function ChartAxis() {
  return (
    <div className="mt-1 flex items-center gap-3 px-2" aria-hidden="true">
      <span className="hidden w-56 shrink-0 sm:block" />
      <div className="relative h-3 flex-1 text-[10px] text-slate-400">
        {AXIS_TICKS.map((tick) => (
          <span
            key={tick}
            className={cn(
              'absolute top-0',
              tick === 0
                ? ''
                : tick === 100
                  ? '-translate-x-full'
                  : '-translate-x-1/2',
            )}
            style={{ left: `${tick}%` }}
          >
            {tick}%
          </span>
        ))}
      </div>
      <span className="hidden w-14 shrink-0 sm:block" />
    </div>
  );
}

function rowAriaLabel(datum: EvaluationChartDatum): string {
  const exam = datum.kind === 'exam' ? 'Evaluación de examen. ' : '';
  const average =
    datum.promedioPct === null
      ? `promedio ${fmtNumber(datum.promedio, 2)}`
      : `promedio ${fmtNumber(datum.promedio, 2)} (${fmtPercent(
          datum.promedioPct,
          1,
        )} del máximo)`;
  const range =
    datum.minimo !== null && datum.maximoObservado !== null
      ? `rango observado de ${fmtNumber(datum.minimo, 2)} a ${fmtNumber(
          datum.maximoObservado,
          2,
        )}`
      : 'rango observado no disponible';
  const max = datum.maxDesconocido
    ? 'máximo posible no disponible'
    : datum.maxInferido
      ? `máximo inferido ${fmtScore(datum.maximo)}`
      : `máximo posible ${fmtScore(datum.maximo)}`;

  return `Abrir evaluación ${datum.fullName}. ${exam}${average}; ${range}; ${max}.`;
}
