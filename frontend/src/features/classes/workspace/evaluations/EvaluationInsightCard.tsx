import { Card, CardContent } from '@/shared/ui/card';
import type { DistributionState } from '@/features/classes/lib/evaluationDistribution';
import { fmtPercent } from '@/shared/lib/format';

export function EvaluationInsightCard({
  state,
  meanPct,
  medianPct,
  deviationPct,
  validCount,
  observedCount,
  dataCoverage,
  anomalyCount,
}: {
  state: DistributionState;
  meanPct: number | null;
  medianPct: number | null;
  deviationPct: number | null;
  validCount: number;
  observedCount: number;
  dataCoverage: number | null;
  anomalyCount: number;
}) {
  return (
    <Card>
      <CardContent className="p-[var(--card-pad)]">
        <h3 className="font-bold text-slate-900">Lectura rápida</h3>
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          {insightText(state, validCount, deviationPct)}
        </p>

        {state === 'valid' || state === 'concentrated' ? (
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            Media {fmtPercent(meanPct, 1)} · Mediana{' '}
            {fmtPercent(medianPct, 1)} · {validCount} de {observedCount} notas
            válidas
            {dataCoverage !== null
              ? ` · cobertura de datos ${fmtPercent(dataCoverage, 0)}`
              : ''}
            {anomalyCount > 0
              ? ` · ${anomalyCount} valores fuera de rango`
              : ''}
            . La lectura describe el grupo; no compara dificultad entre
            evaluaciones.
          </p>
        ) : (
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            {validCount} de {observedCount} notas válidas
            {dataCoverage !== null
              ? ` · cobertura de datos ${fmtPercent(dataCoverage, 0)}`
              : ''}
            {anomalyCount > 0
              ? ` · ${anomalyCount} valores fuera de rango`
              : ''}
            . No se usa la semántica de aprobado/reprobado por evaluación.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function insightText(
  state: DistributionState,
  validCount: number,
  deviationPct: number | null,
): string {
  switch (state) {
    case 'all_zero':
      return 'Todos los resultados numéricos están en 0. Puede ser una evaluación realizada con resultados 0, una evaluación no realizada o una importación incompleta. Revisá la fuente antes de interpretar.';
    case 'no_numeric_data':
      return 'No hay notas numéricas. Revisá etiquetas, retiros o faltantes; el estado no afirma que la evaluación no se haya aplicado.';
    case 'max_unknown':
      return 'No hay un máximo confiable; no se calculan porcentajes ni se construye una lectura de dispersión.';
    case 'insufficient':
      return `Solo hay ${validCount} notas válidas; la muestra es insuficiente para una lectura estable de la distribución.`;
    case 'single_value':
      return 'Todos los resultados numéricos son iguales; no hay dispersión que analizar. Esto no permite concluir dificultad.';
    case 'concentrated':
      return 'La distribución está muy concentrada en un intervalo. Revisá el detalle y la cobertura antes de sacar conclusiones.';
    case 'valid':
      if (deviationPct === null) {
        return 'No hay desviación suficiente para describir dispersión.';
      }
      if (deviationPct < 5) {
        return 'El grupo es muy homogéneo: la mayoría de las notas está muy cerca del promedio.';
      }
      if (deviationPct < 15) {
        return 'La dispersión es moderada: hay diferencias entre estudiantes, pero sin extremos marcados.';
      }
      return 'El grupo está disperso: hay diferencias importantes entre estudiantes. Revisá los casos individuales en el ranking.';
    default:
      return 'Lectura no disponible.';
  }
}
