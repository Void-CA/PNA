import { useMemo } from 'react';

import { mean, median, stdDev } from '@/shared/lib/metrics';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialSelection } from '../../contracts/selection';
import { buildDistribution, buildRows } from './evaluationData';

export function useEvaluationData(
  course: CourseAnalysis | null,
  selectedPartial: PartialSelection,
  evaluationId: string,
) {
  const ordinal: 1 | 2 = selectedPartial === 2 ? 2 : 1;
  const partial = course
    ? ordinal === 1
      ? course.partial1
      : course.partial2
    : null;
  const evaluation =
    partial?.evaluations.find(
      (item) => item.id === decodeURIComponent(evaluationId),
    ) ?? null;

  const rows = useMemo(
    () => (partial && evaluation ? buildRows(partial, evaluation) : []),
    [partial, evaluation],
  );
  const scores = useMemo(
    () => rows.map((row) => row.pct).filter((value): value is number => value !== null),
    [rows],
  );
  const average = evaluation?.average ?? mean(scores);
  const medianValue = median(scores);
  const deviation = stdDev(scores);
  const delivery =
    evaluation && partial
      ? (evaluation.evaluated_count / Math.max(1, partial.students.length)) * 100
      : null;
  const passRate = scores.length
    ? (scores.filter((value) => value >= 60).length / scores.length) * 100
    : null;
  const distribution = useMemo(() => buildDistribution(scores), [scores]);

  return {
    ordinal,
    partial,
    evaluation,
    rows,
    average,
    medianValue,
    deviation,
    delivery,
    passRate,
    distribution,
  };
}
