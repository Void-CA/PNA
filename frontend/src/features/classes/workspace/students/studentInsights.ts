import {
  gradeValueMax,
  gradeValueScore,
  partialShortLabel,
} from '@/features/classes/lib/format';
import { compactEvaluationLabels, shortEvaluationName } from '@/features/classes/lib/evaluationLabels';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { StudentProgressPoint } from './StudentProgressChart';

export function buildProgress(
  course: CourseAnalysis,
  carnet: string,
  ordinal: 1 | 2,
): StudentProgressPoint[] {
  const partial = ordinal === 1 ? course.partial1 : course.partial2;
  if (!partial) return [];

  const student = partial.students.find((item) => item.carnet === carnet);
  if (!student) return [];

  const applied = partial.evaluations.filter((evaluation) => evaluation.applied);
  const labels = compactEvaluationLabels(
    applied.map((evaluation) => evaluation.name),
  );
  const labelById = new Map(
    applied.map((evaluation, position) => [evaluation.id, labels[position]]),
  );

  const points: StudentProgressPoint[] = [];
  partial.evaluations.forEach((evaluation, index) => {
    if (!evaluation.applied) return;
    const grade = student.grades[index];
    const score = gradeValueScore(grade);
    if (score === null) return;

    const max = evaluation.max_score ?? gradeValueMax(grade) ?? 100;
    const denominator = max > 0 ? max : 100;
    points.push({
      key: evaluation.id,
      label: labelById.get(evaluation.id) ?? shortEvaluationName(evaluation.name),
      fullLabel: evaluation.name,
      score: (score / denominator) * 100,
      classAverage:
        evaluation.average !== null
          ? (evaluation.average / denominator) * 100
          : null,
    });
  });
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
