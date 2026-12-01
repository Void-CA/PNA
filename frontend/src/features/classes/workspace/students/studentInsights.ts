import {
  gradeValueScore,
  partialLabel,
  partialShortLabel,
} from '@/features/classes/lib/format';
import { compactEvaluationLabels, shortEvaluationName } from '@/features/classes/lib/evaluationLabels';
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

export type EvaluationStats = ReturnType<typeof collectEvaluationStats>;
