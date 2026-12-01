import { fmtPercent } from '@/shared/lib/format';
import type {
  ProjectionStatus,
  StudentProjection,
} from '../contracts/analytics';

export const PROJECTION_LABELS: Record<ProjectionStatus, string> = {
  definitive: 'Definitivo',
  assured: 'Asegurado',
  feasible: 'Asequible',
  conditional: 'Condicional',
  risky: 'Riesgoso',
  impossible: 'Imposible',
  unknown: 'Sin datos',
};

export const PROJECTION_COLORS: Record<ProjectionStatus, string> = {
  definitive: '#64748b',
  assured: '#047857',
  feasible: '#34d399',
  conditional: '#f59e0b',
  risky: '#f97316',
  impossible: '#f43f5e',
  unknown: '#94a3b8',
};

export const PROJECTION_ORDER: Record<ProjectionStatus, number> = {
  impossible: 0,
  risky: 1,
  conditional: 2,
  unknown: 3,
  feasible: 4,
  assured: 5,
  definitive: 6,
};

/** Clases Tailwind para chips y badges de estado. */
export const PROJECTION_BADGE_CLASSES: Record<ProjectionStatus, string> = {
  definitive: 'border-slate-200 bg-slate-50 text-slate-600',
  assured: 'border-emerald-200 bg-emerald-100 text-emerald-900',
  feasible: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  conditional: 'border-amber-200 bg-amber-50 text-amber-800',
  risky: 'border-orange-200 bg-orange-50 text-orange-800',
  impossible: 'border-rose-200 bg-rose-50 text-rose-700',
  unknown: 'border-slate-200 bg-slate-50 text-slate-500',
};

/** Clases Tailwind para el punto de color del estado. */
export const PROJECTION_DOT_CLASSES: Record<ProjectionStatus, string> = {
  definitive: 'bg-slate-400',
  assured: 'bg-emerald-700',
  feasible: 'bg-emerald-400',
  conditional: 'bg-amber-400',
  risky: 'bg-orange-500',
  impossible: 'bg-rose-500',
  unknown: 'bg-slate-300',
};

export const PROJECTION_HINTS: Record<ProjectionStatus, string> = {
  definitive: 'El curso está cerrado.',
  assured: 'Ya alcanzó el mínimo necesario para aprobar el curso.',
  feasible:
    'Necesita menos de 1 punto o hasta la mitad de los puntos que quedan.',
  conditional:
    'Necesita más de la mitad y hasta tres cuartos de los puntos que quedan.',
  risky: 'Necesita más de tres cuartos de los puntos que quedan.',
  impossible: 'Necesita más puntos de los que quedan.',
  unknown: 'No hay datos suficientes para proyectar.',
};

export function projectionLabel(status: ProjectionStatus): string {
  return PROJECTION_LABELS[status];
}

/** Puntos de proyección, conservando hasta dos decimales en déficits pequeños. */
export function fmtProjectionPoints(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  return String(Number(value.toFixed(2)));
}

/** Valor de puntos restantes compartido por todo el grupo, si existe. */
export function commonRemainingMax(
  values: Array<number | null>,
): number | null {
  let common: number | null = null;
  for (const value of values) {
    if (value === null) continue;
    if (common === null) {
      common = value;
    } else if (Math.abs(common - value) > 1e-6) {
      return null;
    }
  }
  return common;
}

export interface RemainingRange {
  min: number;
  max: number;
}

/** Rango de puntos restantes compartido, si todo el grupo tiene el mismo. */
export function commonRemainingRange(
  students: StudentProjection[],
): RemainingRange | null {
  const min = commonRemainingMax(
    students.map((student) => student.remaining_min),
  );
  const max = commonRemainingMax(
    students.map((student) => student.remaining_max),
  );
  if (min === null || max === null) return null;
  return { min, max };
}

/** Rango de puntos restantes en formato compacto: `45` o `0–45`. */
export function fmtRemainingRange(min: number, max: number): string {
  if (Math.abs(min - max) < 0.01) return fmtProjectionPoints(min);
  return `${fmtProjectionPoints(min)}–${fmtProjectionPoints(max)}`;
}

/** Puntos que todavía puede ganar el estudiante: `45` o `0–45`. */
export function projectionRemainingLabel(
  projection: StudentProjection | null,
): string {
  if (!projection) return '—';
  const min = projection.remaining_min;
  const max = projection.remaining_max;
  if (min === null || max === null) return '—';
  return fmtRemainingRange(min, max);
}

export function projectionCounts(
  students: StudentProjection[],
): Record<ProjectionStatus, number> {
  const counts: Record<ProjectionStatus, number> = {
    definitive: 0,
    assured: 0,
    feasible: 0,
    conditional: 0,
    risky: 0,
    impossible: 0,
    unknown: 0,
  };
  for (const student of students) {
    counts[student.status] += 1;
  }
  return counts;
}

/** Texto compacto para tablas y exportaciones: puntos necesarios. */
export function projectionNeedShortLabel(
  projection: StudentProjection | null,
): string {
  if (!projection || projection.need_remaining === null) return '—';
  if (projection.need_remaining <= 0) return 'Asegurado';
  if (
    projection.remaining_max !== null &&
    projection.need_remaining > projection.remaining_max
  ) {
    return 'No alcanza';
  }
  return fmtProjectionPoints(projection.need_remaining);
}

/** Exigencia compacta para tablas y exportaciones. */
export function projectionRateShortLabel(
  projection: StudentProjection | null,
): string {
  if (
    !projection ||
    projection.need_remaining === null ||
    projection.need_remaining <= 0 ||
    projection.required_rate_low === null
  ) {
    return '—';
  }
  return fmtPercent(projection.required_rate_low * 100, 0);
}

/** Texto corto de lo que falta para el umbral, usando los puntos que quedan. */
export function projectionNeedLabel(
  projection: StudentProjection | null,
): string | null {
  if (!projection) return null;
  const need = projection.need_remaining;
  const remaining = projection.remaining_max;
  if (need === null || remaining === null) return null;
  if (need <= 0) return 'Mínimo asegurado';
  if (need > remaining) {
    return `No alcanza: necesita ${fmtProjectionPoints(
      need,
    )} y quedan ${fmtProjectionPoints(remaining)}`;
  }
  const rate = projection.required_rate_low;
  return `Necesita ${fmtProjectionPoints(need)} de ${fmtProjectionPoints(
    remaining,
  )}${rate === null ? '' : ` (${fmtPercent(rate * 100, 0)})`}`;
}

/** Estados que requieren atención: riesgoso, condicional o imposible. */
export function isProjectionAttention(status: ProjectionStatus): boolean {
  return (
    status === 'risky' || status === 'conditional' || status === 'impossible'
  );
}
