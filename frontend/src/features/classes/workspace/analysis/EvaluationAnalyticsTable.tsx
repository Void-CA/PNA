import { Info } from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { fmtNumber, fmtPercent } from '@/shared/lib/format';
import type {
  EvaluationAnalytics,
  Interval,
  MetricNote,
  PartialEvaluationAnalytics,
  Validity,
} from '@/features/classes/contracts/analytics';

const NOTE_LABELS: Record<MetricNote, string> = {
  zero_variance: 'Sin varianza: la evaluación no separa estudiantes',
  ceiling: 'Techo: al menos la mitad del grupo está en el máximo',
  floor: 'Suelo: al menos la mitad del grupo está en el mínimo',
  max_inferred: 'Máximo inferido por observación, no declarado',
  max_unknown: 'Máximo desconocido',
  low_coverage: 'Cobertura menor al 60% del grupo',
  insufficient_sample: 'Muestra insuficiente para interpretar',
  ci_includes_zero: 'El intervalo de confianza incluye cero',
  weight_assumed: 'Se usaron pesos iguales porque no había una escala común',
  weight_from_max_score: 'Puntos en juego tomados del máximo de la evaluación',
  excluded_component: 'Componente excluido de concentración y alineación',
  heterogeneous_max: 'Los totales de las celdas no son homogéneos',
  out_of_range: 'Hay puntuaciones fuera del rango 0–100%',
  no_loss: 'No se observaron puntos perdidos',
  too_few_evaluations: 'Se necesitan al menos cuatro evaluaciones independientes',
  negative_alignment: 'Alineación negativa: revisar el constructo antes de concluir',
  pending_evaluations: 'Hay evaluaciones pendientes: la participación es provisional',
  planned_mismatch: 'El total observado no coincide con el total planificado',
  structure_unknown: 'No se declaró el total planificado del parcial',
  sensitive_to_weights: 'La participación cambia según la escala de pesos',
  sensitive_to_composition: 'La participación cambia al excluir otra evaluación',
  sensitive_to_reference: 'La alineación cambia de signo según la referencia',
  missing_not_at_random: 'Los estudiantes sin nota en esta evaluación rinden distinto',
};

const VALIDITY_LABEL: Record<Validity, string> = {
  valid: 'Válida',
  provisional: 'Provisional',
  insufficient: 'Insuficiente',
  not_applicable: 'No aplica',
};

const VALIDITY_VARIANT: Record<
  Validity,
  'success' | 'warning' | 'secondary' | 'outline'
> = {
  valid: 'success',
  provisional: 'warning',
  insufficient: 'secondary',
  not_applicable: 'outline',
};

export function EvaluationAnalyticsTable({
  data,
  onOpen,
}: {
  data: PartialEvaluationAnalytics | null;
  onOpen: (id: string) => void;
}) {
  if (!data || data.evaluations.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Concentración y alineación por evaluación</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-500">
            No hay evaluaciones suficientes para analizar en este parcial.
          </p>
        </CardContent>
      </Card>
    );
  }

  const rows = [...data.evaluations].sort((left, right) => {
    const leftShare = left.concentration?.share ?? -1;
    const rightShare = right.concentration?.share ?? -1;
    return rightShare - leftShare;
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Concentración y alineación por evaluación</CardTitle>
        <p className="text-xs text-slate-500">
          Ordenada por participación en la pérdida observada. La concentración usa
          la pérdida por estudiante matriculado; la alineación es la correlación de
          Spearman entre la evaluación y la media ponderada de las demás (o media
          igual si no hay una escala común), con IC 95% por bootstrap (2,000
          remuestreos).
        </p>
      </CardHeader>
      <CardContent className="p-0">
        <DataStatusBanner data={data} />
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Evaluación</TableHead>
              <TableHead className="text-right">Peso</TableHead>
              <TableHead className="text-right">Cobertura</TableHead>
              <TableHead className="text-right">Déficit</TableHead>
              <TableHead className="text-right">Pérdida</TableHead>
              <TableHead className="text-right">Alineación</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const notes = notesFor(row);
              const status = statusFor(row);
              return (
                <TableRow
                  key={row.id}
                  role="link"
                  tabIndex={0}
                  aria-label={`Abrir evaluación ${row.name}`}
                  onClick={() => onOpen(row.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onOpen(row.id);
                    }
                  }}
                  className="cursor-pointer hover:bg-indigo-50/40 focus-visible:bg-indigo-50/60 focus-visible:outline-none"
                >
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-700">{row.name}</span>
                      {row.role === 'component' && (
                        <Badge variant="secondary">Componente</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {row.weight_basis === 'equal'
                      ? 'Igual'
                      : `${fmtNumber(row.weight, 0)} pts`}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="font-mono">
                      {fmtPercent(row.coverage * 100, 0)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      n={row.evaluated_count}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {row.role === 'component'
                      ? '—'
                      : fmtPercent(row.deficit_pct, 1)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div
                      className="font-mono"
                      title={
                        row.concentration
                          ? `Pérdida total: ${fmtNumber(
                              row.concentration.lost_points,
                              1,
                            )} pts · por evaluado: ${fmtNumber(
                              row.concentration.loss_per_participant,
                              1,
                            )} pts · por matriculado: ${fmtNumber(
                              row.concentration.roster_loss_contribution,
                              1,
                            )} pts · ${intervalText(
                              row.concentration.share_ci,
                              100,
                            )} · ${intervalText(
                              row.concentration.share_weight_range,
                              100,
                            )} · ${intervalText(
                              row.concentration.share_composition_range,
                              100,
                            )} · ${intervalText(
                              row.concentration.share_bounds,
                              100,
                            )}`
                          : undefined
                      }
                    >
                      {row.concentration?.share === null ||
                      row.concentration === null
                        ? '—'
                        : fmtPercent(row.concentration.share * 100, 1)}
                    </div>
                    {row.concentration?.share_ci &&
                      row.concentration.share_ci.low !==
                        row.concentration.share_ci.high && (
                        <div className="text-[10px] text-slate-400">
                          IC95{' '}
                          {fmtPercent(row.concentration.share_ci.low * 100, 0)}–
                          {fmtPercent(row.concentration.share_ci.high * 100, 0)}
                        </div>
                      )}
                    {row.concentration?.share_bounds &&
                      row.concentration.share_bounds.low !==
                        row.concentration.share_bounds.high && (
                        <div className="text-[10px] text-amber-600">
                          Rango{' '}
                          {fmtPercent(
                            row.concentration.share_bounds.low * 100,
                            0,
                          )}
                          –
                          {fmtPercent(
                            row.concentration.share_bounds.high * 100,
                            0,
                          )}
                        </div>
                      )}
                    {row.concentration && row.concentration.validity !== 'valid' && (
                      <div className="mt-0.5">
                        <Badge
                          variant={VALIDITY_VARIANT[row.concentration.validity]}
                          className="text-[10px]"
                        >
                          {VALIDITY_LABEL[row.concentration.validity]}
                        </Badge>
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <AlignmentCell row={row} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant={status.variant}
                        className="whitespace-nowrap text-[10px]"
                      >
                        {status.label}
                      </Badge>
                      {notes.length > 0 && (
                        <span
                          title={notes.join('. ')}
                          aria-label={notes.join('. ')}
                          className="inline-flex"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <Info size={13} className="shrink-0 text-slate-400" />
                        </span>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <p className="px-4 py-3 text-[11px] text-slate-500">
          Peso = puntos en juego (ponderación oficial, máximo de la evaluación o
          peso igual, según la escala disponible). Déficit = 100% − promedio
          normalizado. Pérdida = participación en la pérdida observada por
          estudiante matriculado; el IC es un bootstrap de estudiantes, el rango
          por pendientes se muestra debajo de la pérdida y los rangos de pesos y
          composición aparecen en el tooltip. Válida describe la calidad
          del dato, no la significancia estadística: el intervalo de confianza
          sigue siendo la referencia. Provisional significa que el resultado es
          usable con salvedades; Insuficiente, que no hay muestra o cobertura para
          interpretarlo. Una correlación negativa no es una alerta automática:
          puede indicar un constructo distinto o un efecto de techo/suelo en las
          demás evaluaciones.
        </p>
      </CardContent>
    </Card>
  );
}

function DataStatusBanner({ data }: { data: PartialEvaluationAnalytics }) {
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
          {pending ? ` · ${pending}` : ''}. La participación y la alineación son
          provisionales hasta cerrar el parcial.
        </span>
      </div>
    );
  }

  if (data.data_status === 'unknown') {
    return (
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
        <Badge variant="outline">Estructura sin declarar</Badge>
        <span>
          {observed}. No se puede saber cuántos puntos faltan; las métricas describen
          solo el conjunto observado.
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-sky-100 bg-sky-50/60 px-4 py-2.5 text-xs text-sky-900">
      <Badge variant="info">Completo, sin cerrar</Badge>
      <span>
        {observed} {planned}. No se esperan más puntos, pero el parcial aún no está
        cerrado; ciérralo para declararlo definitivo.{mismatch}
      </span>
    </div>
  );
}

function AlignmentCell({ row }: { row: EvaluationAnalytics }) {
  const alignment = row.alignment;
  if (!alignment || alignment.rho === null) {
    return (
      <div>
        <div className="font-mono text-slate-400">—</div>
        {alignment && alignment.validity !== 'valid' && (
          <Badge
            variant={VALIDITY_VARIANT[alignment.validity]}
            className="mt-0.5 text-[10px]"
          >
            {VALIDITY_LABEL[alignment.validity]}
          </Badge>
        )}
      </div>
    );
  }

  const interval =
    alignment.ci_low !== null && alignment.ci_high !== null
      ? `[${alignment.ci_low.toFixed(2)}, ${alignment.ci_high.toFixed(2)}]`
      : null;

  const missingness =
    alignment.missingness_gap === null
      ? 'sin faltantes comparables'
      : `faltantes ${alignment.missingness_gap >= 0 ? '+' : ''}${alignment.missingness_gap.toFixed(1)} pts`;

  return (
    <div
      title={`Kendall tau-b: ${
        alignment.tau_b === null ? 'n/a' : alignment.tau_b.toFixed(3)
      } · LOO ${intervalText(alignment.loo_range, 1)} · ${missingness} · referencia: ${
        alignment.reference
      }`}
    >
      <div className="font-mono text-slate-700">
        {alignment.rho >= 0 ? '+' : ''}
        {alignment.rho.toFixed(2)}
        <span className="ml-1 text-[10px] text-slate-400">n={alignment.n}</span>
      </div>
      {interval && (
        <div className="text-[10px] text-slate-400">IC {interval}</div>
      )}
      {alignment.validity !== 'valid' && (
        <Badge
          variant={VALIDITY_VARIANT[alignment.validity]}
          className="mt-0.5 text-[10px]"
        >
          {VALIDITY_LABEL[alignment.validity]}
        </Badge>
      )}
    </div>
  );
}

function intervalText(interval: Interval | null | undefined, scale: number): string {
  if (!interval) return 'sin intervalo';
  const label = interval.kind === 'confidence' ? 'IC' : 'rango';
  return `${label} [${fmtNumber(interval.low * scale, 1)}, ${fmtNumber(
    interval.high * scale,
    1,
  )}]`;
}

function notesFor(row: EvaluationAnalytics): string[] {
  const notes = new Set<MetricNote>();
  row.concentration?.notes.forEach((note) => notes.add(note));
  row.alignment?.notes.forEach((note) => notes.add(note));
  return [...notes].map((note) => NOTE_LABELS[note]);
}

function statusFor(row: EvaluationAnalytics): {
  label: string;
  variant: 'success' | 'warning' | 'secondary' | 'outline';
} {
  if (row.role === 'component') {
    return { label: 'No aplica', variant: 'outline' };
  }

  const validities = [
    row.concentration?.validity,
    row.alignment?.validity,
  ].filter((value): value is Validity => value !== undefined && value !== null);

  if (validities.length === 0) {
    return { label: 'No aplica', variant: 'outline' };
  }
  if (validities.every((value) => value === 'valid')) {
    return { label: 'Válida', variant: 'success' };
  }
  if (
    validities.every(
      (value) => value === 'insufficient' || value === 'not_applicable',
    )
  ) {
    return { label: 'Insuficiente', variant: 'secondary' };
  }
  return { label: 'Provisional', variant: 'warning' };
}
