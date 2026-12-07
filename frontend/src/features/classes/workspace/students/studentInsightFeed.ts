import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';
import {
  ATTENDANCE_MIN_PCT,
  allowedAbsences,
} from '@/features/classes/lib/risk';
import { partialLabel, partialShortLabel } from '@/features/classes/lib/format';
import type { StudentProjection } from '@/features/classes/contracts/analytics';
import type { CourseStudentSummary } from '@/features/classes/contracts/course';
import { buildStudentSituation, type SituationTone } from './studentSituation';
import type { EvaluationStats } from './studentInsights';
import type { PartialOrdinal, StudentPartialView } from './studentPartial';

export type StudentInsightTone =
  | 'positive'
  | 'warning'
  | 'negative'
  | 'neutral'
  | 'info';

export type StudentInsightLink =
  | {
      kind: 'evaluation';
      evaluationId: string;
      partial: PartialOrdinal;
    }
  | { kind: 'evaluations'; partial: PartialOrdinal }
  | { kind: 'attendance'; partial: PartialOrdinal }
  | { kind: 'students' }
  | { kind: 'imports'; partial: PartialOrdinal };

export interface StudentInsight {
  id: string;
  tone: StudentInsightTone;
  title: string;
  detail?: string;
  link?: StudentInsightLink;
}

export interface StudentInsightInput {
  student: CourseStudentSummary;
  partial1: StudentPartialView;
  partial2: StudentPartialView;
  projection: StudentProjection | null;
  evaluationStats: EvaluationStats;
  rank: number | null;
  rankTies: number | null;
  finalsCount: number;
  percentile: number | null;
}

const MAX_INSIGHTS = 7;

function situationTone(tone: SituationTone): StudentInsightTone {
  switch (tone) {
    case 'approved':
    case 'assured':
    case 'feasible':
      return 'positive';
    case 'failed':
    case 'impossible':
      return 'negative';
    case 'conditional':
    case 'risky':
      return 'warning';
    default:
      return 'neutral';
  }
}

function missingPartialInsights(
  views: Record<PartialOrdinal, StudentPartialView>,
): StudentInsight[] {
  const result: StudentInsight[] = [];
  for (const view of [views[1], views[2]]) {
    if (!view.partial) {
      result.push({
        id: `missing-partial-${view.ordinal}`,
        tone: 'info',
        title: `Falta el ${partialLabel(view.ordinal).toLowerCase()}`,
        detail: view.attendance
          ? 'Hay asistencia registrada, pero faltan las notas del parcial.'
          : 'No hay notas ni asistencia de este parcial.',
        link: { kind: 'imports', partial: view.ordinal },
      });
    } else if (!view.student) {
      result.push({
        id: `missing-student-${view.ordinal}`,
        tone: 'warning',
        title: `Sin registro en el ${partialLabel(view.ordinal).toLowerCase()}`,
        detail: 'El estudiante no aparece en la planilla de notas de este parcial.',
        link: { kind: 'imports', partial: view.ordinal },
      });
    }
  }
  return result;
}

function attendanceInsight(
  views: Record<PartialOrdinal, StudentPartialView>,
): StudentInsight | null {
  const known = [views[1], views[2]].filter(
    (view) => view.attendanceStudent?.pct !== null &&
      view.attendanceStudent?.pct !== undefined,
  );
  if (known.length === 0) return null;

  const lost = known.filter((view) => view.right === 'lost');
  if (lost.length > 0) {
    return {
      id: 'attendance-lost',
      tone: 'negative',
      title:
        lost.length === 1
          ? `Sin derecho a examen en el ${partialLabel(lost[0].ordinal).toLowerCase()}`
          : 'Sin derecho a examen en ambos parciales',
      detail: lost
        .map(
          (view) =>
            `${partialShortLabel(view.ordinal)}: ${fmtPercent(
              view.attendanceStudent?.pct,
              1,
            )} (mínimo ${ATTENDANCE_MIN_PCT}%)`,
        )
        .join(' · '),
      link: { kind: 'attendance', partial: lost[0].ordinal },
    };
  }

  const margins = known
    .map((view) => {
      const record = view.attendanceStudent;
      if (!record) return null;
      return {
        view,
        margin: allowedAbsences(
          record.present,
          record.absent,
          record.justified,
          record.other,
        ).remaining,
      };
    })
    .filter(
      (
        item,
      ): item is {
        view: StudentPartialView;
        margin: number;
      } => item !== null,
    );

  if (margins.length === 0) return null;

  const tightest = margins.reduce((current, item) =>
    item.margin < current.margin ? item : current,
  );

  return {
    id: 'attendance-margin',
    tone: tightest.margin <= 0 ? 'warning' : 'neutral',
    title:
      tightest.margin <= 0
        ? `Sin margen de ausencias en el ${partialLabel(
            tightest.view.ordinal,
          ).toLowerCase()}`
        : `Puede faltar a ${tightest.margin} sesión${
            tightest.margin === 1 ? '' : 'es'
          } más`,
    detail: `El margen más ajustado está en el ${partialLabel(
      tightest.view.ordinal,
    ).toLowerCase()} (${fmtPercent(
      tightest.view.attendanceStudent?.pct,
      1,
    )} de asistencia; mínimo ${ATTENDANCE_MIN_PCT}%).`,
    link: { kind: 'attendance', partial: tightest.view.ordinal },
  };
}

function pendingInsight(
  views: Record<PartialOrdinal, StudentPartialView>,
): StudentInsight | null {
  const pending = [views[1], views[2]]
    .filter((view) => view.stats.pending > 0)
    .sort((first, second) => second.stats.pending - first.stats.pending);
  const total = pending.reduce((sum, view) => sum + view.stats.pending, 0);
  if (total === 0) return null;

  return {
    id: 'pending',
    tone: 'warning',
    title: `Tiene ${total} entrega${total === 1 ? '' : 's'} pendiente${
      total === 1 ? '' : 's'
    }`,
    detail: pending
      .map(
        (view) => `${partialShortLabel(view.ordinal)}: ${view.stats.pending}`,
      )
      .join(' · '),
    link: { kind: 'evaluations', partial: pending[0].ordinal },
  };
}

function deltaInsight(
  views: Record<PartialOrdinal, StudentPartialView>,
): StudentInsight | null {
  const first = views[1];
  const second = views[2];
  if (
    !first.student ||
    !second.student ||
    !first.hasStudentScores ||
    !second.hasStudentScores
  ) {
    return null;
  }

  const delta = second.student.np - first.student.np;
  const provisional =
    first.student.in_progress || second.student.in_progress;

  return {
    id: 'delta',
    tone: delta > 0 ? 'positive' : delta < 0 ? 'negative' : 'neutral',
    title:
      delta === 0
        ? 'Mantuvo su nota entre parciales'
        : delta > 0
          ? `Mejoró ${fmtScore(Math.abs(delta))} pts entre parciales`
          : `Bajó ${fmtScore(Math.abs(delta))} pts entre parciales`,
    detail: `${partialShortLabel(1)} ${fmtScore(
      first.student.np,
    )} → ${partialShortLabel(2)} ${fmtScore(second.student.np)}${
      provisional ? ' · provisional' : ''
    }`,
  };
}

function evaluationInsight({
  best,
  worst,
}: EvaluationStats): StudentInsight | null {
  if (!best) return null;
  if (!worst || best.id === worst.id) {
    return {
      id: 'best-evaluation',
      tone: 'positive',
      title: `Su mejor evaluación fue ${best.name}`,
      detail: `${fmtPercent(best.pct, 0)} sobre el máximo.`,
      link: {
        kind: 'evaluation',
        evaluationId: best.id,
        partial: best.partial,
      },
    };
  }

  const gap = best.pct - worst.pct;
  if (gap >= 15) {
    return {
      id: 'evaluation-range',
      tone: 'warning',
      title: 'Notas desiguales entre evaluaciones',
      detail: `Mejor: ${best.name} (${fmtPercent(
        best.pct,
        0,
      )}) · Más baja: ${worst.name} (${fmtPercent(worst.pct, 0)})`,
      link: {
        kind: 'evaluation',
        evaluationId: worst.id,
        partial: worst.partial,
      },
    };
  }

  return {
    id: 'best-evaluation',
    tone: 'positive',
    title: `Su mejor evaluación fue ${best.name}`,
    detail: `${fmtPercent(
      best.pct,
      0,
    )} sobre el máximo · La más baja: ${worst.name} (${fmtPercent(
      worst.pct,
      0,
    )})`,
    link: {
      kind: 'evaluation',
      evaluationId: best.id,
      partial: best.partial,
    },
  };
}

function consistencyInsight(
  views: Record<PartialOrdinal, StudentPartialView>,
): StudentInsight | null {
  const variable = [views[1], views[2]].find(
    (view) => view.consistency?.band === 'variable',
  );
  if (!variable?.consistency) return null;

  return {
    id: 'consistency',
    tone: 'warning',
    title: `Notas variables en el ${partialLabel(
      variable.ordinal,
    ).toLowerCase()}`,
    detail: `Desviación estándar ${fmtNumber(
      variable.consistency.sd_pct,
      1,
    )} pts · ${variable.consistency.evaluations_used} evaluaciones utilizables.`,
  };
}

export function buildStudentInsightFeed({
  student,
  partial1,
  partial2,
  projection,
  evaluationStats,
  rank,
  rankTies,
  finalsCount,
  percentile,
}: StudentInsightInput): StudentInsight[] {
  const views: Record<PartialOrdinal, StudentPartialView> = {
    1: partial1,
    2: partial2,
  };
  const items: StudentInsight[] = missingPartialInsights(views);

  const situation = buildStudentSituation(student, projection);
  if (situation.kind === 'projection' || situation.kind === 'definitive') {
    items.push({
      id: 'situation',
      tone: situationTone(situation.tone),
      title:
        situation.kind === 'definitive'
          ? `Resultado final: ${situation.headline}`
          : situation.headline,
      detail: situation.detail,
    });
  }

  const attendance = attendanceInsight(views);
  if (attendance) items.push(attendance);

  const pending = pendingInsight(views);
  if (pending) items.push(pending);

  const delta = deltaInsight(views);
  if (delta) items.push(delta);

  const evaluation = evaluationInsight(evaluationStats);
  if (evaluation) items.push(evaluation);

  const consistency = consistencyInsight(views);
  if (consistency) items.push(consistency);

  if (student.final_is_definitive && rank !== null) {
    const detail = [
      percentile === null
        ? null
        : `Percentil ${Math.round(percentile)} de la clase.`,
      rankTies !== null && rankTies > 1
        ? `${rankTies} estudiantes comparten la nota.`
        : null,
    ]
      .filter(Boolean)
      .join(' ');

    items.push({
      id: 'rank',
      tone: 'neutral',
      title: `Top ${rank} de ${finalsCount}`,
      detail: detail || undefined,
      link: { kind: 'students' },
    });
  }

  return items.slice(0, MAX_INSIGHTS);
}
