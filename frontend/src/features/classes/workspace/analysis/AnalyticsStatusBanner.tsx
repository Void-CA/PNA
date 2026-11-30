import { Badge } from '@/shared/ui/badge';
import { fmtNumber } from '@/shared/lib/format';
import type { PartialEvaluationAnalytics } from '@/features/classes/contracts/analytics';

export function AnalyticsStatusBanner({
  data,
}: {
  data: PartialEvaluationAnalytics;
}) {
  const observed = `${fmtNumber(data.observed_weight, 0)} pts observados`;
  const planned =
    data.planned_total === null
      ? 'sin total planificado'
      : `de ${fmtNumber(data.planned_total, 0)} pts planificados`;
  const pending =
    data.pending_weight === null
      ? null
      : `${fmtNumber(data.pending_weight, 0)} pts pendientes`;
  const mismatch =
    data.planned_total !== null &&
    Math.abs(data.observed_weight - data.planned_total) > 0.5
      ? ' El total observado no coincide con el planificado.'
      : '';

  if (data.status === 'closed') {
    return (
      <div className="flex flex-wrap items-center gap-2 border-b border-emerald-100 bg-emerald-50/60 px-4 py-2.5 text-xs text-emerald-800">
        <Badge variant="success">Parcial cerrado</Badge>
        <span>
          {observed} {planned}. Las métricas se tratan como definitivas.{mismatch}
        </span>
      </div>
    );
  }

  if (data.data_status === 'partial') {
    return (
      <div className="flex flex-wrap items-center gap-2 border-b border-amber-100 bg-amber-50/60 px-4 py-2.5 text-xs text-amber-900">
        <Badge variant="warning">Parcial en curso</Badge>
        <span>
          {observed} {planned}
          {pending ? ` · ${pending}` : ''}. Las métricas de participación y
          alineación son provisionales hasta que el examen tenga notas
          registradas.
        </span>
      </div>
    );
  }

  if (data.data_status === 'unknown') {
    return (
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
        <Badge variant="outline">Estructura sin declarar</Badge>
        <span>
          {observed}. No se puede saber cuántos puntos faltan; las métricas
          describen solo el conjunto observado.
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-sky-100 bg-sky-50/60 px-4 py-2.5 text-xs text-sky-900">
      <Badge variant="info">Completo, sin examen</Badge>
      <span>
        {observed} {planned}. No se esperan más puntos, pero el examen no tiene
        notas mayores que 0; el parcial sigue en curso.{mismatch}
      </span>
    </div>
  );
}
