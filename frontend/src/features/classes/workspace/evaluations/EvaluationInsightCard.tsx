import { Card, CardContent } from '@/shared/ui/card';

export function EvaluationInsightCard({
  applied,
  allZero,
  passRate,
}: {
  applied: boolean;
  allZero: boolean;
  passRate: number | null;
}) {
  return (
    <Card>
      <CardContent className="p-[var(--card-pad)]">
        <h3 className="font-bold text-slate-900">Lectura rápida</h3>
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          {applied
            ? passRate === null
              ? 'No hay notas suficientes para calcular la tasa de aprobación.'
              : passRate >= 80
                ? 'La mayoría del grupo alcanzó al menos el 60% de la evaluación.'
                : passRate >= 50
                  ? 'Aproximadamente la mitad del grupo alcanzó el 60% de la evaluación.'
                  : 'Menos de la mitad del grupo alcanzó el 60% de la evaluación.'
            : allZero
              ? 'Todos los puntajes están en 0. Es probable que la evaluación aún no se haya realizado; cuando se aplique, aquí verás su distribución y ranking.'
              : 'La evaluación aún no tiene notas. Cuando se aplique, aquí verás su distribución y ranking.'}
        </p>
      </CardContent>
    </Card>
  );
}
