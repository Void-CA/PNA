import { useMemo } from 'react';

import { sameScore } from '@/shared/lib/metrics';
import type { StudentProjection } from '@/features/classes/contracts/analytics';
import type { ClassDetail } from '@/features/classes/contracts/class';
import type {
  CourseAnalysis,
  CourseStudentSummary,
} from '@/features/classes/contracts/course';
import { buildProgress, collectEvaluationStats } from './studentInsights';
import { buildStudentInsightFeed, type StudentInsight } from './studentInsightFeed';
import {
  buildPartialComparison,
  buildPartialView,
  type StudentComparison,
  type StudentPartialView,
} from './studentPartial';
import type { StudentProgressPoint } from './StudentProgressChart';

export interface StudentPageData {
  course: CourseAnalysis;
  student: CourseStudentSummary;
  partial1: StudentPartialView;
  partial2: StudentPartialView;
  comparison: StudentComparison;
  projection: StudentProjection | null;
  progress1: StudentProgressPoint[];
  progress2: StudentProgressPoint[];
  evaluationStats: ReturnType<typeof collectEvaluationStats>;
  insightFeed: StudentInsight[];
  rank: number | null;
  percentile: number | null;
  rankTies: number | null;
  previous: CourseStudentSummary | null;
  next: CourseStudentSummary | null;
}

export function useStudentPageData(
  course: CourseAnalysis | null,
  detail: ClassDetail | null,
  carnet: string,
): StudentPageData | null {
  return useMemo(() => {
    if (!course) return null;

    const student = course.students.find((item) => item.carnet === carnet);
    if (!student) return null;

    const partial1 = buildPartialView(course, detail, carnet, 1);
    const partial2 = buildPartialView(course, detail, carnet, 2);
    const projection =
      detail?.analytics.projection?.students.find(
        (item) => item.carnet === carnet,
      ) ?? null;
    const progress1 = buildProgress(course, carnet, 1);
    const progress2 = buildProgress(course, carnet, 2);
    const evaluationStats = collectEvaluationStats(course, carnet);

    const finalGrade = student.final_grade;
    const finalsCount = course.students.filter(
      (item) => item.final_grade !== null,
    ).length;
    const rank = student.final_top;
    const percentile = student.final_percentile;
    const rankTies =
      finalGrade === null
        ? null
        : course.students.filter(
            (item) =>
              item.final_grade !== null &&
              sameScore(item.final_grade, finalGrade),
          ).length;
    const siblings = [...course.students].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    const index = siblings.findIndex((item) => item.carnet === student.carnet);
    const previous = index > 0 ? siblings[index - 1] : null;
    const next =
      index >= 0 && index < siblings.length - 1 ? siblings[index + 1] : null;

    return {
      course,
      student,
      partial1,
      partial2,
      comparison: buildPartialComparison({ 1: partial1, 2: partial2 }),
      projection,
      progress1,
      progress2,
      evaluationStats,
      insightFeed: buildStudentInsightFeed({
        student,
        partial1,
        partial2,
        projection,
        evaluationStats,
        rank,
        rankTies,
        finalsCount,
        percentile,
      }),
      rank,
      percentile,
      rankTies,
      previous,
      next,
    };
  }, [course, detail, carnet]);
}
