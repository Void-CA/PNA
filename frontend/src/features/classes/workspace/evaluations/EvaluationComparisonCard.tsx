import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

import { Card, CardContent } from '@/shared/ui/card';
import { fmtNumber } from '@/shared/lib/format';
import { classOverviewPath } from '@/features/classes/lib/paths';
import type { PartialAnalysis } from '@/features/classes/contracts/gradebook';
import type { EvaluationRow } from './evaluationData';

export function EvaluationComparisonCard({
  classId,
  ordinal,
  partial,
  evaluation,
  average,
  passRate,
  rows,
}: {
  classId: string;
  ordinal: 1 | 2;
  partial: PartialAnalysis;
  evaluation: { applied: boolean; evaluated_count: number; missing_count: number };
  average: number | null;
  passRate: number | null;
  rows: EvaluationRow[];
}) {
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-[var(--card-pad)]">
          <h3 className="font-bold text-slate-900">Comparación</h3>
          <div className="mt-3 space-y-2 text-sm">
            <ComparisonRow
              label="Promedio de la evaluación"
              value={fmtNumber(average, 2)}
            />
            <ComparisonRow
              label="Promedio del parcial"
              value={fmtNumber(partial.class.overall_average, 2)}
              to={classOverviewPath(classId, { partial: ordinal })}
            />
            <ComparisonRow
              label="Estudiantes evaluados"
              value={`${evaluation.evaluated_count} de ${partial.students.length}`}
            />
            <ComparisonRow
              label="Sin nota"
              value={String(evaluation.missing_count)}
            />
            <ComparisonRow
              label="Sobre el promedio"
              value={String(rows.filter((row) => row.aboveAverage).length)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-[var(--card-pad)]">
          <h3 className="font-bold text-slate-900">Lectura rápida</h3>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            {evaluation.applied
              ? passRate === null
                ? 'No hay notas suficientes para calcular la tasa de aprobación.'
                : passRate >= 80
                  ? 'La mayoría del grupo alcanzó al menos el 60% de la evaluación.'
                  : passRate >= 50
                    ? 'Aproximadamente la mitad del grupo alcanzó el 60% de la evaluación.'
                    : 'Menos de la mitad del grupo alcanzó el 60% de la evaluación.'
              : 'La evaluación aún no tiene notas. Cuando se aplique, aquí verás su distribución y ranking.'}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function ComparisonRow({
  label,
  value,
  to,
}: {
  label: string;
  value: string;
  to?: string;
}) {
  if (to) {
    return (
      <Link
        to={to}
        className="group flex items-center justify-between gap-3 rounded-md px-1 py-0.5 transition-colors hover:bg-indigo-50/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <span className="text-xs text-slate-500">{label}</span>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800">
          {value}
          <ChevronRight
            size={12}
            className="text-slate-300 transition-colors group-hover:text-indigo-500"
          />
        </span>
      </Link>
    );
  }

  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-slate-500">{label}</span>
      <span className="text-xs font-semibold text-slate-800">{value}</span>
    </div>
  );
}
