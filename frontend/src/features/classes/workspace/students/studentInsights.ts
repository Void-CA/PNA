import {
  gradeValueScore,
  needsLabel,
  partialLabel,
  partialShortLabel,
} from '@/features/classes/lib/format';
import { compactEvaluationLabels, shortEvaluationName } from '@/features/classes/lib/evaluationLabels';
import { PASSING_SCORE } from '@/features/classes/lib/risk';
import { fmtNumber, fmtScore } from '@/shared/lib/format';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { StudentProgressPoint } from './StudentProgressChart';

export function buildProgress(
  course: CourseAnalysis,
  carnet: string,
): StudentProgressPoint[] {
  const points: StudentProgressPoint[] = [];
  for (const [ordinal, partial] of [
    [1, course.partial1],
    [2, course.partial2],
  ] as const) {
    if (!partial) continue;
    const student = partial.students.find((item) => item.carnet === carnet);
    if (!student) continue;
    const applied = partial.evaluations.filter((evaluation) => evaluation.applied);
    const labels = compactEvaluationLabels(
      applied.map((evaluation) => evaluation.name),
    );
    const labelById = new Map(
      applied.map((evaluation, position) => [evaluation.id, labels[position]]),
    );
    partial.evaluations.forEach((evaluation, index) => {
      if (!evaluation.applied) return;
      const score = gradeValueScore(student.grades[index]);
      if (score === null) return;
      const max = evaluation.max_score ?? 100;
      points.push({
        key: `${ordinal}:${evaluation.id}`,
        label: `${partialShortLabel(ordinal)} · ${
          labelById.get(evaluation.id) ?? shortEvaluationName(evaluation.name)
        }`,
        fullLabel: `${partialLabel(ordinal)} · ${evaluation.name}`,
        partial: ordinal,
        score: max > 0 ? (score / max) * 100 : 0,
        classAverage:
          evaluation.average !== null && max > 0
            ? (evaluation.average / max) * 100
            : null,
      });
    });
  }
  return points;
}

export function collectEvaluationStats(course: CourseAnalysis, carnet: string) {
  const items: {
    id: string;
    name: string;
    pct: number;
    partial: 1 | 2;
  }[] = [];
  let missing = 0;

  for (const [ordinal, partial] of [
    [1, course.partial1],
    [2, course.partial2],
  ] as const) {
    if (!partial) continue;
    const student = partial.students.find((item) => item.carnet === carnet);
    if (!student) continue;
    partial.evaluations.forEach((evaluation, index) => {
      if (!evaluation.applied) return;
      const score = gradeValueScore(student.grades[index]);
      const max = evaluation.max_score;
      if (score === null) {
        missing += 1;
        return;
      }
      const denominator = max && max > 0 ? max : 100;
      items.push({
        id: evaluation.id,
        name: `${partialShortLabel(ordinal)} · ${evaluation.name}`,
        pct: (score / denominator) * 100,
        partial: ordinal,
      });
    });
  }

  const best = items.reduce<(typeof items)[number] | null>(
    (current, item) => (!current || item.pct > current.pct ? item : current),
    null,
  );
  const worst = items.reduce<(typeof items)[number] | null>(
    (current, item) => (!current || item.pct < current.pct ? item : current),
    null,
  );

  return { best, worst, missing };
}

export function buildGoal(student: CourseAnalysis['students'][number]) {
  if (student.final_grade !== null && student.final_is_definitive) {
    const approved = student.final_grade >= PASSING_SCORE;
    return {
      value: fmtScore(student.final_grade),
      label: approved ? 'Aprobado' : 'Reprobado',
      badge: approved ? ('success' as const) : ('destructive' as const),
      hint: approved
        ? `La nota final alcanzó el mínimo de ${PASSING_SCORE}. La asistencia se revisa aparte.`
        : `La nota final no alcanzó el mínimo de ${PASSING_SCORE}. La asistencia se revisa aparte.`,
      margin: null,
    };
  }

  if (student.np1 !== null) {
    if (!student.mathematically_possible) {
      return {
        value: '—',
        label: 'No alcanza',
        badge: 'destructive' as const,
        hint: `Con la fórmula oficial, necesitaría ${fmtNumber(student.points_needed_in_p2 ?? 0, 0)} puntos en el ${partialLabel(2).toLowerCase()} y el máximo es 100. Esto no cambia el riesgo del parcial.`,
        margin: 0,
      };
    }

    const needed = student.points_needed_in_p2 ?? 0;
    return {
      value: needsLabel(needed),
      label: `Para el ${partialLabel(2).toLowerCase()}`,
      badge: 'warning' as const,
      hint: `Con ${fmtScore(student.np1)} en el ${partialLabel(1).toLowerCase()}, necesita ${fmtNumber(needed, 0)} puntos en el ${partialLabel(2).toLowerCase()} para llegar a ${PASSING_SCORE}. La nota final es el promedio de ambos parciales.`,
      margin: 100 - needed,
    };
  }

  if (student.final_grade !== null) {
    return {
      value: fmtScore(student.final_grade),
      label: 'Provisional',
      badge: 'warning' as const,
      hint: 'La nota final aún no es definitiva: falta cerrar al menos un parcial.',
      margin: null,
    };
  }

  return {
    value: '—',
    label: 'Sin notas',
    badge: 'secondary' as const,
    hint: 'Todavía no hay notas de parcial para calcular la meta.',
    margin: null,
  };
}
