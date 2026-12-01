import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import type { EvaluationChartDatum } from '@/features/classes/lib/evaluationChartData';

import { EvaluationRangeChart } from '../EvaluationRangeChart';

export function PartialEvaluationChart({
  data,
  onOpenEvaluation,
}: {
  data: EvaluationChartDatum[];
  onOpenEvaluation: (datum: EvaluationChartDatum) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Promedio y rango por evaluación</CardTitle>
        <p className="text-xs text-slate-500">
          La barra sólida es el promedio; la banda clara va de la nota mínima
          a la máxima observada. La escala es el porcentaje del máximo de cada
          evaluación y la línea punteada marca el 100%. El examen se muestra en
          azul. Haz clic en una evaluación para abrir su detalle.
        </p>
      </CardHeader>
      <CardContent>
        <EvaluationRangeChart
          data={data}
          onOpenEvaluation={onOpenEvaluation}
        />
      </CardContent>
    </Card>
  );
}
