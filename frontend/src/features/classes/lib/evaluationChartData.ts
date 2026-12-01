import type {
  EvaluationKind,
  EvaluationSummary,
} from '@/features/classes/contracts/gradebook';

/**
 * @deprecated Adaptador del gráfico actual de promedio/rango.
 * El contrato estadístico canónico vive en `evaluationDistribution.ts`.
 * Se mantiene hasta migrar la UI.
 */
export interface EvaluationChartDatum {
  /** Identificador estable de la evaluación. */
  id: string;
  /** Nombre completo para la fila y el tooltip. */
  fullName: string;
  kind: EvaluationKind;
  /** Promedio en la unidad de puntos de la evaluación. */
  promedio: number;
  /** Menor puntaje observado, en la unidad de puntos de la evaluación. */
  minimo: number | null;
  /** Mayor puntaje observado, en la unidad de puntos de la evaluación. */
  maximoObservado: number | null;
  /** Máximo posible; null si no hay una fuente confiable. */
  maximo: number | null;
  /** Promedio como porcentaje del máximo. */
  promedioPct: number | null;
  /** Mínimo observado como porcentaje del máximo. */
  minimoPct: number | null;
  /** Máximo observado como porcentaje del máximo. */
  maximoObservadoPct: number | null;
  /** Puntos que le faltan al promedio para llegar al máximo. */
  brecha: number | null;
  /** Brecha como porcentaje del máximo. */
  brechaPct: number | null;
  /** El máximo se infirió del mejor puntaje observado. */
  maxInferido: boolean;
  /** No hay un máximo confiable para normalizar la evaluación. */
  maxDesconocido: boolean;
  evaluados: number;
  sinNota: number;
  peso: number | null;
}

function percentage(value: number | null, max: number | null): number | null {
  if (value === null || max === null || max <= 0) {
    return null;
  }
  return Math.min(100, Math.max(0, (value / max) * 100));
}

export function buildEvaluationChartData(
  evaluations: EvaluationSummary[],
): EvaluationChartDatum[] {
  return evaluations
    .filter((evaluation) => evaluation.applied)
    .map((evaluation) => {
      const promedio = evaluation.average ?? 0;
      const maxDesconocido =
        evaluation.max_score_source === 'unknown' ||
        evaluation.max_score === null ||
        evaluation.max_score <= 0;
      const maximo = maxDesconocido ? null : evaluation.max_score;
      const minimo = evaluation.lowest_score;
      const maximoObservado = evaluation.highest_score;
      const promedioPct = percentage(promedio, maximo);

      return {
        id: evaluation.id,
        fullName: evaluation.name,
        kind: evaluation.kind,
        promedio,
        minimo,
        maximoObservado,
        maximo,
        promedioPct,
        minimoPct: percentage(minimo, maximo),
        maximoObservadoPct: percentage(maximoObservado, maximo),
        brecha: maximo === null ? null : Math.max(0, maximo - promedio),
        brechaPct:
          promedioPct === null ? null : Math.max(0, 100 - promedioPct),
        maxInferido:
          !maxDesconocido && evaluation.max_score_source === 'observed',
        maxDesconocido,
        evaluados: evaluation.evaluated_count,
        sinNota: evaluation.missing_count,
        peso: evaluation.weight_percent,
      };
    });
}
