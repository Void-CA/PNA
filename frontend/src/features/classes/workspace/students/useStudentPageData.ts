import { useMemo } from 'react';

import { percentileOf } from '@/shared/lib/metrics';
import {
  academicRiskFromPercent,
  attendanceRightFromPct,
  type AcademicRisk,
  type AttendanceRight,
} from '@/features/classes/lib/risk';
import type { AttendanceStudentSummary } from '@/features/classes/contracts/attendance';
import type {
  CourseAnalysis,
  CourseStudentSummary,
} from '@/features/classes/contracts/course';
import type { StudentPartialSummary } from '@/features/classes/contracts/gradebook';
import { buildProgress, collectEvaluationStats } from './studentInsights';
import type { StudentProgressPoint } from './StudentProgressChart';

export interface StudentPageData {
  course: CourseAnalysis;
  student: CourseStudentSummary;
  partial1: StudentPartialSummary | null;
  partial2: StudentPartialSummary | null;
  attendance1: AttendanceStudentSummary | null;
  attendance2: AttendanceStudentSummary | null;
  progress: StudentProgressPoint[];
  evaluationStats: ReturnType<typeof collectEvaluationStats> | null;
  finals: number[];
  rank: number | null;
  percentile: number | null;
  delta: number | null;
  previous: CourseStudentSummary | null;
  next: CourseStudentSummary | null;
  p1Risk: AcademicRisk;
  right1: AttendanceRight;
  right2: AttendanceRight;
  knownRights: AttendanceRight[];
  preservedRights: number;
  rightsTone: 'rose' | 'teal' | 'indigo';
}

export function useStudentPageData(
  course: CourseAnalysis | null,
  carnet: string,
): StudentPageData | null {
  const progress = useMemo(
    () => (course ? buildProgress(course, carnet) : []),
    [course, carnet],
  );
  const evaluationStats = useMemo(
    () => (course ? collectEvaluationStats(course, carnet) : null),
    [course, carnet],
  );

  const student = course?.students.find((item) => item.carnet === carnet) ?? null;
  if (!course || !student) return null;

  const partial1 =
    course.partial1?.students.find((item) => item.carnet === carnet) ?? null;
  const partial2 =
    course.partial2?.students.find((item) => item.carnet === carnet) ?? null;
  const attendance1 =
    course.attendance1?.students.find((item) => item.carnet === carnet) ?? null;
  const attendance2 =
    course.attendance2?.students.find((item) => item.carnet === carnet) ?? null;

  const finals = course.students
    .map((item) => item.final_grade)
    .filter((value): value is number => value !== null);
  const rank =
    student.final_grade === null
      ? null
      : [...course.students]
          .filter((item) => item.final_grade !== null)
          .sort((a, b) => (b.final_grade ?? 0) - (a.final_grade ?? 0))
          .findIndex((item) => item.carnet === student.carnet) + 1;
  const percentile =
    student.final_grade === null
      ? null
      : percentileOf(finals, student.final_grade);
  const delta = partial1 && partial2 ? partial2.np - partial1.np : null;

  const siblings = [...course.students].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  const index = siblings.findIndex((item) => item.carnet === student.carnet);
  const previous = index > 0 ? siblings[index - 1] : null;
  const next = index >= 0 && index < siblings.length - 1 ? siblings[index + 1] : null;

  const p1Risk =
    partial1 && partial1.status !== 'InProgress'
      ? academicRiskFromPercent(partial1.progress_pct)
      : 'no_data';

  const right1 = attendanceRightFromPct(attendance1?.pct);
  const right2 = attendanceRightFromPct(attendance2?.pct);
  const knownRights = [right1, right2].filter((right) => right !== 'no_data');
  const preservedRights = knownRights.filter(
    (right) => right === 'preserved',
  ).length;
  const rightsTone = knownRights.some((right) => right === 'lost')
    ? 'rose'
    : knownRights.length > 0
      ? 'teal'
      : 'indigo';

  return {
    course,
    student,
    partial1,
    partial2,
    attendance1,
    attendance2,
    progress,
    evaluationStats,
    finals,
    rank,
    percentile,
    delta,
    previous,
    next,
    p1Risk,
    right1,
    right2,
    knownRights,
    preservedRights,
    rightsTone,
  };
}
