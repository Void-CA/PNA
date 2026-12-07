import { Users } from 'lucide-react';

import { Card, CardContent } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { fmtScore } from '@/shared/lib/format';
import type {
  ComparisonCell,
  ComparisonTone,
  StudentPartialView,
} from './studentPartial';
import type { StudentPageData } from './useStudentPageData';

const TONE_CLASS: Record<ComparisonTone, string> = {
  positive: 'text-emerald-700',
  warning: 'text-amber-700',
  negative: 'text-rose-700',
  muted: 'text-slate-400',
};

function partialStatus(view: StudentPartialView): string | null {
  if (!view.info) return null;
  if (view.info.status === 'closed') {
    return view.info.status_reason === 'exam' ? 'Cerrado por examen' : 'Cerrado';
  }
  return 'En curso';
}

function appliedSummary(view: StudentPartialView): string {
  if (!view.partial) return 'Sin notas importadas';
  if (view.stats.total === 0) return 'Sin evaluaciones';
  return `${view.stats.applied} de ${view.stats.total} evaluaciones aplicadas`;
}

function courseContext(view: StudentPartialView): string {
  const status =
    partialStatus(view) ??
    (view.partial ? 'Vista rápida' : view.attendance ? 'Solo asistencia' : 'Sin datos');
  return `${status} · ${appliedSummary(view)}`;
}

function positionLabel(view: StudentPartialView): string {
  const top = view.student?.top ?? null;
  const percentile = view.student?.percentile ?? null;
  const parts = [
    top === null ? null : `Top ${top}`,
    percentile === null ? null : `P${Math.round(percentile)}`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : '—';
}

export function StudentComparisonCard({ data }: { data: StudentPageData }) {
  const finalValue =
    data.student.final_grade === null
      ? '—'
      : fmtScore(data.student.final_grade);
  const hasAttendance =
    data.partial1.attendance !== null || data.partial2.attendance !== null;
  const hasPosition =
    (data.partial1.student?.top ?? null) !== null ||
    (data.partial2.student?.top ?? null) !== null ||
    (data.partial1.student?.percentile ?? null) !== null ||
    (data.partial2.student?.percentile ?? null) !== null;
  const rows = hasAttendance
    ? data.comparison.rows
    : data.comparison.rows.filter(
        (row) => row.id !== 'attendance' && row.id !== 'right',
      );

  return (
    <Card>
      <CardContent className="p-0">
        <div className="border-b border-slate-100 px-[var(--card-pad)] py-3">
          <h3 className="text-sm font-bold text-slate-900">
            Comparación de parciales
          </h3>
          <p className="text-[11px] text-slate-500">
            Recorrido del mismo estudiante en cada parcial. El estado del curso
            y la posición en el grupo se muestran aparte.
          </p>
        </div>

        <div className="border-b border-slate-100 bg-slate-50/60 px-[var(--card-pad)] py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Contexto del curso
          </div>
          <div className="mt-1 grid gap-1 text-[11px] leading-relaxed text-slate-600 sm:grid-cols-2">
            <p>
              <span className="font-semibold text-slate-700">
                Primer parcial:
              </span>{' '}
              {courseContext(data.partial1)}
            </p>
            <p>
              <span className="font-semibold text-slate-700">
                Segundo parcial:
              </span>{' '}
              {courseContext(data.partial2)}
            </p>
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Métrica</TableHead>
              <TableHead>Primer parcial</TableHead>
              <TableHead>Segundo parcial</TableHead>
              <TableHead>Cambio</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="text-xs font-semibold text-slate-600">
                  {row.label}
                </TableCell>
                <TableCell>
                  <ComparisonCellView cell={row.first} />
                </TableCell>
                <TableCell>
                  <ComparisonCellView cell={row.second} />
                </TableCell>
                <TableCell>
                  <ComparisonChange cell={row.change} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {!hasAttendance && (
          <p className="border-t border-slate-100 px-[var(--card-pad)] py-2 text-[11px] text-slate-500">
            Sin planilla de asistencia importada en estos parciales: no se puede
            calcular el derecho a examen.
          </p>
        )}

        {hasPosition && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 px-[var(--card-pad)] py-2 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-slate-500">
              <Users size={12} aria-hidden /> Contexto del grupo
            </span>
            <span>
              Posición en el grupo: P1 {positionLabel(data.partial1)} · P2{' '}
              {positionLabel(data.partial2)}
            </span>
          </div>
        )}

        <div className="border-t border-slate-100 px-[var(--card-pad)] py-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Nota final
            </div>
            <div className="font-mono text-sm font-bold text-slate-800">
              {finalValue}
            </div>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            Entregas registradas = evaluaciones aplicadas con un registro del
            estudiante. Pendientes = evaluaciones aplicadas sin registro. El
            estado del curso y la posición en el grupo son contexto; «Sin
            planilla» significa que el parcial no tiene asistencia importada.
            Un guion significa que todavía no hay datos.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function ComparisonCellView({ cell }: { cell: ComparisonCell }) {
  return (
    <div>
      <div
        className={`text-xs font-semibold ${
          cell.tone ? TONE_CLASS[cell.tone] : 'text-slate-800'
        }`}
      >
        {cell.text}
      </div>
      {cell.hint && (
        <div className="text-[10px] text-slate-400">{cell.hint}</div>
      )}
    </div>
  );
}

function ComparisonChange({ cell }: { cell: ComparisonCell | null }) {
  if (!cell) {
    return <span className="text-xs text-slate-300">—</span>;
  }
  return <ComparisonCellView cell={cell} />;
}
