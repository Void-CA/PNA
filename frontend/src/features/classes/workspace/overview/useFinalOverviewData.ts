import { useMemo } from 'react';

import { fmtPercent, fmtScore } from '@/shared/lib/format';
import {
  partialLabel,
  partialShortLabel,
} from '@/features/classes/lib/format';
import {
  academicRiskBasisForPhase,
  academicRiskFromFinal,
  isAcademicRisk,
  isAttendanceRisk,
} from '@/features/classes/lib/risk';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import {
  OUTCOME_COLORS,
  RISK_ORDER,
  attendanceRightForFinal,
  bucketize,
  type AttentionItem,
} from './overviewData';

export function useFinalOverviewData(course: CourseAnalysis) {
  const distribution = useMemo(
    () =>
      bucketize(
        course.students
          .map((student) => student.final_grade)
          .filter((value): value is number => value !== null),
        100,
      ),
    [course],
  );

  const outcomeData = useMemo(
    () => [
      {
        name: 'Aprobados',
        value: course.class.approved_count,
        color: OUTCOME_COLORS.approved,
        range: 'pass',
      },
      {
        name: 'Reprobados',
        value: course.class.failed_count,
        color: OUTCOME_COLORS.failed,
        range: 'fail',
      },
      {
        name: 'En curso',
        value: course.class.in_progress_count,
        color: OUTCOME_COLORS.in_progress,
        range: 'none',
      },
    ],
    [course],
  );

  const comparison = [
    {
      name: partialLabel(1),
      promedio: course.partial1?.class.overall_average ?? null,
      partial: 1 as const,
    },
    {
      name: partialLabel(2),
      promedio: course.partial2?.class.overall_average ?? null,
      partial: 2 as const,
    },
    {
      name: 'Final',
      promedio: course.class.average_final,
      partial: 'final' as const,
    },
  ];

  const attendanceByCarnet = useMemo(
    () => ({
      p1: new Map(
        (course.attendance1?.students ?? []).map((student) => [
          student.carnet,
          student.pct,
        ]),
      ),
      p2: new Map(
        (course.attendance2?.students ?? []).map((student) => [
          student.carnet,
          student.pct,
        ]),
      ),
    }),
    [course.attendance1, course.attendance2],
  );

  const finalKnownCount = course.students.filter(
    (student) => student.final_grade !== null,
  ).length;
  const missingPartial: 1 | 2 | null = !course.partial1
    ? 1
    : !course.partial2
      ? 2
      : null;

  const academicRiskCount = course.students.filter((student) =>
    isAcademicRisk(academicRiskFromFinal(student.final_grade)),
  ).length;
  const academicNoDataCount = course.students.length - finalKnownCount;

  const attendanceRiskCount = course.students.filter((student) => {
    const right = attendanceRightForFinal(student.carnet, attendanceByCarnet);
    return right === 'lost';
  }).length;
  const hasAttendance = [course.attendance1, course.attendance2].some((analysis) =>
    (analysis?.students ?? []).some((student) => student.pct !== null),
  );

  const attention = useMemo<AttentionItem[]>(() => {
    return course.students
      .map((student) => {
        const risk = academicRiskFromFinal(student.final_grade);
        const right = attendanceRightForFinal(student.carnet, attendanceByCarnet);
        const first = attendanceByCarnet.p1.get(student.carnet) ?? null;
        const second = attendanceByCarnet.p2.get(student.carnet) ?? null;
        const attendanceDetail =
          [
            first !== null
              ? `${partialShortLabel(1)} ${fmtPercent(first, 0)}`
              : null,
            second !== null
              ? `${partialShortLabel(2)} ${fmtPercent(second, 0)}`
              : null,
          ]
            .filter(Boolean)
            .join(' · ') || 'Sin datos';
        return {
          carnet: student.carnet,
          name: student.name,
          academicRisk: risk,
          academicRiskBasis: academicRiskBasisForPhase('final', student.final_grade),
          academicDetail:
            student.final_grade !== null
              ? `Final ${fmtScore(student.final_grade)}${
                  student.final_is_definitive ? '' : ' prov.'
                } / 70`
              : 'Sin nota final',
          attendanceRight: right,
          attendanceDetail,
          sortValue: student.final_grade ?? 101,
        };
      })
      .filter(
        (student) =>
          isAcademicRisk(student.academicRisk) ||
          isAttendanceRisk(student.attendanceRight),
      )
      .sort(
        (a, b) =>
          RISK_ORDER[a.academicRisk] - RISK_ORDER[b.academicRisk] ||
          a.sortValue - b.sortValue,
      )
      .slice(0, 10)
      .map(({ sortValue: _sortValue, ...item }) => item);
  }, [course.students, attendanceByCarnet]);

  return {
    distribution,
    outcomeData,
    comparison,
    academicRiskCount,
    academicNoDataCount,
    finalKnownCount,
    missingPartial,
    attendanceRiskCount,
    hasAttendance,
    attention,
  };
}
