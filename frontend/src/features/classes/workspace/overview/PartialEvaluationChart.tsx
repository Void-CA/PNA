import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import type { EvaluationAverageDatum } from '@/features/classes/lib/evaluationChartData';

import { EvaluationAverageChart } from '../EvaluationAverageChart';

export function PartialEvaluationChart({
  data,
  onOpenEvaluation,
}: {
  data: EvaluationAverageDatum[];
  onOpenEvaluation: (datum: EvaluationAverageDatum) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Promedio y faltante por evaluación</CardTitle>
        <p className="text-xs text-slate-500">
          La barra completa equivale al máximo de la evaluación; la parte clara es
          lo que falta para alcanzarlo. El examen se muestra en azul. Haz clic en
          una evaluación para abrir su detalle.
        </p>
      </CardHeader>
      <CardContent>
        <EvaluationAverageChart
          data={data}
          onOpenEvaluation={onOpenEvaluation}
        />
      </CardContent>
    </Card>
  );
}
