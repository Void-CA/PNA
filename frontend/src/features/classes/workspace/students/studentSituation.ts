import { fmtNumber, fmtScore } from '@/shared/lib/format';
import { PASSING_SCORE } from '@/features/classes/lib/risk';
import { fmtProjectionPoints } from '@/features/classes/lib/projection';
import type { StudentProjection } from '@/features/classes/contracts/analytics';
import type { CourseStudentSummary } from '@/features/classes/contracts/course';

/** Suma mínima de ambos parciales para que el promedio redondeado llegue a 70. */
export const MIN_PASSING_SUM = 139;

export type SituationTone =
  | 'approved'
  | 'failed'
  | 'assured'
  | 'feasible'
  | 'conditional'
  | 'risky'
  | 'impossible'
  | 'unknown';

export interface StudentSituation {
  kind: 'definitive' | 'projection' | 'pending' | 'no_data';
  tone: SituationTone;
  title: string;
  headline: string;
  detail: string;
  np1: number | null;
  np2: number | null;
  evaluated: number | null;
  lost: number | null;
  pending: number | null;
  maxAchievable: number | null;
  needRemaining: number | null;
  requiredRate: number | null;
}

export function buildStudentSituation(
  student: CourseStudentSummary,
  projection: StudentProjection | null,
): StudentSituation {
  const np1 = student.np1;
  const np2 = student.np2;

  if (student.final_grade !== null && student.final_is_definitive) {
    const approved = student.final_grade >= PASSING_SCORE;
    return {
      kind: 'definitive',
      tone: approved ? 'approved' : 'failed',
      title: 'Resultado del curso',
      headline: fmtScore(student.final_grade),
      detail: `${approved ? 'Aprobado' : 'Reprobado'} · Primer parcial ${fmtScore(
        np1,
      )} · Segundo parcial ${fmtScore(np2)} · mínimo ${PASSING_SCORE}`,
      np1,
      np2,
      evaluated: projection?.np2_evaluated ?? null,
      lost: projection?.np2_lost ?? null,
      pending: 0,
      maxAchievable: np2,
      needRemaining: 0,
      requiredRate: null,
    };
  }

  if (projection) {
    const remaining = projection.remaining_max;
    const need = projection.need_remaining;
    const rate =
      need !== null && remaining !== null && remaining > 0
        ? need / remaining
        : null;
    const max = projection.np2_max_achievable;
    const maxFinal =
      np1 !== null && max !== null ? Math.round((np1 + max) / 2) : null;
    const base = {
      np1,
      np2,
      evaluated: projection.np2_evaluated,
      lost: projection.np2_lost,
      pending: remaining,
      maxAchievable: max,
      needRemaining: need,
      requiredRate: rate,
    } as const;

    if (projection.status === 'unknown' || need === null || remaining === null) {
      return {
        ...base,
        kind: 'projection',
        tone: 'unknown',
        title: 'Proyección al cierre',
        headline: 'Sin datos suficientes',
        detail:
          'No hay una base consistente para proyectar. Revisa el estado de los parciales.',
      };
    }

    if (projection.status === 'assured' || need <= 0) {
      return {
        ...base,
        kind: 'projection',
        tone: 'assured',
        title: 'Proyección al cierre',
        headline: 'Mínimo asegurado',
        detail:
          'Ya suma los 139 puntos necesarios entre ambos parciales; no depende de lo que quede por evaluar.',
      };
    }

    if (projection.status === 'impossible' || need > remaining) {
      return {
        ...base,
        kind: 'projection',
        tone: 'impossible',
        title: 'Proyección al cierre',
        headline: 'No alcanza',
        detail: `Necesita ${fmtProjectionPoints(
          need,
        )} y solo quedan ${fmtProjectionPoints(remaining)} puntos.`,
      };
    }

    const tone: SituationTone =
      projection.status === 'risky'
        ? 'risky'
        : projection.status === 'conditional'
          ? 'conditional'
          : 'feasible';
    const riskNote =
      tone === 'risky'
        ? ' · Exigencia alta: necesita casi todos los puntos que quedan'
        : '';

    return {
      ...base,
      kind: 'projection',
      tone,
      title: 'Proyección al cierre',
      headline: `Necesita ${fmtProjectionPoints(
        need,
      )} de ${fmtProjectionPoints(remaining)} pts`,
      detail: `${fmtNumber((rate ?? 0) * 100, 0)}% de lo que queda · NP2 máximo ${fmtScore(
        max,
      )}${maxFinal === null ? '' : ` · final máxima ${maxFinal}`}${riskNote}`,
    };
  }

  if (np1 !== null && np2 !== null) {
    return {
      kind: 'pending',
      tone: 'conditional',
      title: 'Cierre provisional',
      headline: fmtScore(student.final_grade ?? Math.round((np1 + np2) / 2)),
      detail: `Primer parcial ${fmtScore(
        np1,
      )} · Segundo parcial ${fmtScore(
        np2,
      )}. La nota final se declara definitiva cuando ambos exámenes tienen notas registradas.`,
      np1,
      np2,
      evaluated: null,
      lost: null,
      pending: null,
      maxAchievable: np2,
      needRemaining: null,
      requiredRate: null,
    };
  }

  if (np1 !== null) {
    const need = Math.max(MIN_PASSING_SUM - np1, 0);
    return {
      kind: 'pending',
      tone: 'conditional',
      title: 'Falta el segundo parcial',
      headline: `Necesita ${fmtNumber(need, 0)} de 100 pts`,
      detail: `Con ${fmtScore(np1)} en el primer parcial. El segundo parcial todavía no tiene notas.`,
      np1,
      np2: null,
      evaluated: null,
      lost: null,
      pending: 100,
      maxAchievable: 100,
      needRemaining: need,
      requiredRate: need / 100,
    };
  }

  if (np2 !== null) {
    return {
      kind: 'pending',
      tone: 'conditional',
      title: 'Falta el primer parcial',
      headline: 'Sin nota final todavía',
      detail: `El segundo parcial registra ${fmtScore(
        np2,
      )}. La nota final se calcula cuando exista el primer parcial.`,
      np1: null,
      np2,
      evaluated: null,
      lost: null,
      pending: null,
      maxAchievable: null,
      needRemaining: null,
      requiredRate: null,
    };
  }

  return {
    kind: 'no_data',
    tone: 'unknown',
    title: 'Situación del curso',
    headline: 'Sin notas',
    detail: 'Todavía no hay notas de parcial para calcular la proyección.',
    np1: null,
    np2: null,
    evaluated: null,
    lost: null,
    pending: null,
    maxAchievable: null,
    needRemaining: null,
    requiredRate: null,
  };
}
