import type {
  EvaluationKind,
  EvaluationSummary,
} from '@/features/classes/contracts/gradebook';

import { compactEvaluationLabels } from './evaluationLabels';

export interface EvaluationAverageDatum {
  /** Identificador estable de la evaluación. */
  id: string;
  /** Clave única usada por el eje X; nunca es el nombre visible. */
  key: string;
  /** Etiqueta compacta y única para el eje X. */
  label: string;
  /** Nombre completo para el tooltip. */
  fullName: string;
  kind: EvaluationKind;
  promedio: number;
  faltante: number;
  maximo: number;
}

export function buildEvaluationAverageData(
  evaluations: EvaluationSummary[],
): EvaluationAverageDatum[] {
  const applied = evaluations.filter((evaluation) => evaluation.applied);
  const labels = compactEvaluationLabels(
    applied.map((evaluation) => evaluation.name),
  );

  return applied.map((evaluation, index) => {
    const maximo = evaluation.max_score ?? 0;
    const promedio = evaluation.average ?? 0;
    return {
      id: evaluation.id,
      key: `${evaluation.id}:${index}`,
      label: labels[index],
      fullName: evaluation.name,
      kind: evaluation.kind,
      promedio,
      faltante: Math.max(0, maximo - promedio),
      maximo,
    };
  });
}
