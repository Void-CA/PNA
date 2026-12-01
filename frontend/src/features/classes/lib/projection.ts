import { fmtNumber, fmtPercent } from '@/shared/lib/format';
import type {
  ProjectionStatus,
  StudentProjection,
} from '../contracts/analytics';

export const PROJECTION_LABELS: Record<ProjectionStatus, string> = {
  definitive: 'Definitivo',
  feasible: 'Asequible',
  conditional: 'Condicional',
  impossible: 'Imposible',
  unknown: 'Sin datos',
};

export const PROJECTION_COLORS: Record<ProjectionStatus, string> = {
  definitive: '#64748b',
  feasible: '#10b981',
  conditional: '#f59e0b',
  impossible: '#f43f5e',
  unknown: '#94a3b8',
};

export const PROJECTION_ORDER: Record<ProjectionStatus, number> = {
  impossible: 0,
  conditional: 1,
  unknown: 2,
  feasible: 3,
  definitive: 4,
};

export function projectionLabel(status: ProjectionStatus): string {
  return PROJECTION_LABELS[status];
}

export function projectionCounts(
  students: StudentProjection[],
): Record<ProjectionStatus, number> {
  const counts: Record<ProjectionStatus, number> = {
    definitive: 0,
    feasible: 0,
    conditional: 0,
    impossible: 0,
    unknown: 0,
  };
  for (const student of students) {
    counts[student.status] += 1;
  }
  return counts;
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
    return `No alcanza: necesita ${fmtNumber(need, 0)} y quedan ${fmtNumber(
      remaining,
      0,
    )}`;
  }
  const rate = projection.required_rate_low;
  return `Necesita ${fmtNumber(need, 0)} de ${fmtNumber(remaining, 0)}${
    rate === null ? '' : ` (${fmtPercent(rate * 100, 0)})`
  }`;
}

/** Estados que requieren atención: condicional o imposible. */
export function isProjectionAttention(status: ProjectionStatus): boolean {
  return status === 'conditional' || status === 'impossible';
}
