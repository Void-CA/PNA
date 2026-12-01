import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { Badge } from '@/shared/ui/badge';
import { Card, CardContent } from '@/shared/ui/card';
import { fmtScore } from '@/shared/lib/format';
import type {
  DistributionDiagnostics,
  DistributionState,
  MaxConfidence,
} from '@/features/classes/lib/evaluationDistribution';

export function EvaluationDistributionCard({
  distribution,
  maxScore,
  state,
  maxConfidence,
  diagnostics,
  title = 'Distribución de notas',
  description = 'Porcentaje de la nota máxima obtenida por cada estudiante.',
}: {
  distribution: { label: string; count: number }[];
  maxScore: number | null;
  state: DistributionState;
  maxConfidence: MaxConfidence;
  diagnostics?: DistributionDiagnostics;
  title?: string;
  description?: string;
}) {
  const unavailable =
    maxConfidence === 'unknown' || distribution.length === 0;

  return (
    <Card className="xl:col-span-2">
      <CardContent className="p-[var(--card-pad)]">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900">{title}</h3>
            <p className="text-xs text-slate-500">{description}</p>
          </div>
          <Badge variant="secondary">
            Máx. {fmtScore(maxScore)}
            {maxConfidence === 'inferred' && (
              <span
                className="ml-0.5 text-amber-600"
                title="Máximo inferido del mejor puntaje observado"
              >
                *
              </span>
            )}
          </Badge>
        </div>

        <StateNote state={state} maxConfidence={maxConfidence} />

        {unavailable ? (
          <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 px-4 text-center text-sm text-slate-500">
            {unavailableText(state, maxConfidence)}
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={distribution}
                margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10 }}
                  interval={0}
                  angle={-20}
                  dy={8}
                  height={42}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {distribution.map((entry) => (
                    <Cell
                      key={entry.label}
                      fill={entry.label === '90-100%' ? '#0ea5e9' : '#6366f1'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {diagnostics && (
          <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] text-slate-500">
            <Chip label={`${diagnostics.validCount} válidas`} />
            <Chip label={`${diagnostics.observedCount} observadas`} />
            {diagnostics.labelCount > 0 && (
              <Chip label={`${diagnostics.labelCount} etiquetas`} />
            )}
            {diagnostics.withdrawnCount > 0 && (
              <Chip label={`${diagnostics.withdrawnCount} RM`} />
            )}
            {diagnostics.missingCount > 0 && (
              <Chip label={`${diagnostics.missingCount} sin nota`} />
            )}
            {diagnostics.anomalyCount > 0 && (
              <Chip
                label={`${diagnostics.anomalyCount} anomalías`}
                tone="warning"
              />
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function unavailableText(
  state: DistributionState,
  maxConfidence: MaxConfidence,
): string {
  if (maxConfidence === 'unknown') {
    return 'No se normaliza ni se dibuja un histograma sin un máximo confiable.';
  }

  switch (state) {
    case 'all_zero':
      return 'Todos los valores están en 0: el histograma no aporta información.';
    case 'single_value':
      return 'Todos los valores son iguales: no hay una distribución que dibujar.';
    case 'no_numeric_data':
      return 'No hay notas numéricas para construir una distribución.';
    case 'insufficient':
      return 'La muestra es insuficiente para dibujar un histograma estable.';
    default:
      return 'No hay una distribución numérica normalizable para esta evaluación.';
  }
}

function StateNote({
  state,
  maxConfidence,
}: {
  state: DistributionState;
  maxConfidence: MaxConfidence;
}) {
  if (maxConfidence === 'unknown') {
    return (
      <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
        Máximo desconocido: no se calculan porcentajes ni se normaliza la
        distribución.
      </p>
    );
  }

  if (state === 'all_zero') {
    return (
      <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
        Todos los resultados numéricos están en 0. Puede ser una evaluación
        realizada con 0, no realizada o una importación incompleta; revisá la
        fuente antes de interpretar.
      </p>
    );
  }

  if (state === 'no_numeric_data') {
    return (
      <p className="mb-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
        No hay notas numéricas. Revisá etiquetas, retiros o faltantes; este
        estado no afirma que la evaluación no se haya aplicado.
      </p>
    );
  }

  if (state === 'single_value') {
    return (
      <p className="mb-3 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] leading-relaxed text-sky-800">
        Todos los resultados numéricos son iguales: no hay dispersión que
        mostrar.
      </p>
    );
  }

  if (state === 'insufficient') {
    return (
      <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
        Muestra insuficiente para una lectura estable de la distribución.
      </p>
    );
  }

  return null;
}

function Chip({
  label,
  tone = 'default',
}: {
  label: string;
  tone?: 'default' | 'warning';
}) {
  return (
    <span
      className={
        tone === 'warning'
          ? 'rounded-full bg-amber-100 px-2 py-0.5 text-amber-700'
          : 'rounded-full bg-slate-100 px-2 py-0.5'
      }
    >
      {label}
    </span>
  );
}
