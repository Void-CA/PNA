import { useMemo } from 'react';

import type { PartialEvaluationAnalytics } from '@/features/classes/contracts/analytics';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialSelection } from '../../contracts/selection';
import {
  buildEvaluationDistributions,
  type EvaluationDistribution,
} from '@/features/classes/lib/evaluationDistribution';

import { buildRows } from './evaluationData';

export interface EvaluationHistogramBin {
  label: string;
  count: number;
}

export interface EvaluationLabelCount {
  label: string;
  count: number;
}

export function useEvaluationData(
  course: CourseAnalysis | null,
  selectedPartial: PartialSelection,
  evaluationId: string,
  analytics: PartialEvaluationAnalytics | null,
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

  const roles = useMemo(
    () =>
      new Map(
        (analytics?.evaluations ?? []).map((item) => [
          item.id,
          item.role,
        ]),
      ),
    [analytics],
  );

  const distributions = useMemo(
    () =>
      partial
        ? buildEvaluationDistributions(partial, {
            roleByEvaluationId: roles,
          })
        : [],
    [partial, roles],
  );

  const distribution = useMemo(
    () =>
      evaluation
        ? (distributions.find((item) => item.id === evaluation.id) ?? null)
        : null,
    [distributions, evaluation],
  );

  const rows = useMemo(
    () =>
      partial && evaluation && distribution
        ? buildRows(partial, evaluation, distribution)
        : [],
    [partial, evaluation, distribution],
  );

  const histogram: EvaluationHistogramBin[] = useMemo(
    () =>
      distribution?.bins10
        ? distribution.bins10.map((count, index) => ({
            label: `${index * 10}-${index === 9 ? 100 : (index + 1) * 10}%`,
            count,
          }))
        : [],
    [distribution],
  );

  const labelBreakdown: EvaluationLabelCount[] = useMemo(() => {
    if (!partial || !evaluation) return [];

    const counts = new Map<string, number>();
    for (const student of partial.students) {
      const grade = student.grades[evaluation.position];
      if (grade?.status === 'label' && grade.value.trim()) {
        counts.set(grade.value, (counts.get(grade.value) ?? 0) + 1);
      }
    }

    return [...counts.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((left, right) => right.count - left.count);
  }, [partial, evaluation]);

  const validCount = distribution?.diagnostics.validCount ?? 0;
  const observedCount =
    distribution?.diagnostics.observedCount ?? partial?.students.length ?? 0;
  const dataCoverage =
    observedCount > 0 ? (validCount / observedCount) * 100 : null;

  return {
    ordinal,
    partial,
    evaluation,
    distribution,
    rows,
    histogram,
    labelBreakdown,
    validCount,
    observedCount,
    dataCoverage,
    isComponent: distribution?.role === 'component',
  };
}

export type { EvaluationDistribution };
