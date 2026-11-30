import { useMemo } from 'react';

import { pearson } from '@/shared/lib/metrics';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialSelection } from '../../contracts/selection';
import {
  buildAttendancePairs,
  buildDeltaStats,
  buildEvaluationRows,
  type EvaluationAnalysisRow,
} from './analysisData';

export function useAnalysisData(
  course: CourseAnalysis | null,
  selectedPartial: PartialSelection,
) {
  const ordinal: 1 | 2 = selectedPartial === 2 ? 2 : 1;
  const partial = course
    ? ordinal === 1
      ? course.partial1
      : course.partial2
    : null;

  const attendancePairs = useMemo(
    () => (course ? buildAttendancePairs(course) : []),
    [course],
  );
  const attendanceCorrelation = useMemo(
    () => pearson(attendancePairs),
    [attendancePairs],
  );

  const evalRows = useMemo(
    () => (partial ? buildEvaluationRows(partial) : []),
    [partial],
  );
  const correlations = useMemo(
    () =>
      evalRows.flatMap((row) => {
        const correlation = pearson(row.pairs);
        return correlation && correlation.n >= 10
          ? [{ ...row, correlation }]
          : [];
      }),
    [evalRows],
  );

  const deltaStats = useMemo(
    () => (course ? buildDeltaStats(course) : null),
    [course],
  );

  return {
    ordinal,
    partial,
    attendancePairs,
    attendanceCorrelation,
    evalRows,
    correlations,
    deltaStats,
  };
}

export type { EvaluationAnalysisRow };
