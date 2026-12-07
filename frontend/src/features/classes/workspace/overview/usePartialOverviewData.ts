import { useMemo } from 'react';

import { fmtPercent, fmtScore } from '@/shared/lib/format';
import { partialShortLabel } from '@/features/classes/lib/format';
import {
  courseOutcomeFromFinal,
  isAttendanceRisk,
  type CourseOutcome,
} from '@/features/classes/lib/risk';
import {
  PROJECTION_COLORS,
  PROJECTION_LABELS,
  PROJECTION_ORDER,
  isProjectionAttention,
  projectionCounts,
  projectionNeedLabel,
} from '@/features/classes/lib/projection';
import type {
  ClassProjection,
  PartialEvaluationAnalytics,
  ProjectionStatus,
} from '@/features/classes/contracts/analytics';
import type { AttendanceAnalysis } from '@/features/classes/contracts/attendance';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialAnalysis } from '@/features/classes/contracts/gradebook';
import { buildEvaluationDistributions } from '@/features/classes/lib/evaluationDistribution';
import {
  OUTCOME_COLORS,
  bucketize,
  type AttentionItem,
} from './overviewData';

export type PartialOverviewStatusMode = 'projection' | 'outcome' | 'none';

export function usePartialOverviewData(
  course: CourseAnalysis,
  analysis: PartialAnalysis,
  attendance: AttendanceAnalysis | null,
  ordinal: 1 | 2,
  analytics: PartialEvaluationAnalytics | null = null,
  projection: ClassProjection | null = null,
) {
  const applied = analysis.evaluations.filter((evaluation) => evaluation.applied).length;
  const expectedTotal = analytics?.planned_total ?? 100;
  const observedTotal =
    analytics?.evaluated_weight ?? analysis.class.evaluated_total;
  const pendingTotal =
    analytics?.planned_total != null
      ? Math.max(0, analytics.planned_total - (analytics.evaluated_weight ?? 0))
      : (analytics?.pending_weight ?? null);
  const statusMode: PartialOverviewStatusMode =
    projection !== null && projection.phase !== 'definitive'
      ? 'projection'
      : course.class.finals_are_definitive
        ? 'outcome'
        : 'none';

  const distribution = useMemo(
    () =>
      bucketize(
        analysis.students
          .filter((student) => !student.in_progress)
          .map((student) => student.np),
        100,
      ),
    [analysis],
  );

  const projectionByCarnet = useMemo(
    () =>
      new Map(
        (projection?.students ?? []).map((student) => [
          student.carnet,
          student,
        ]),
      ),
    [projection],
  );

  const projectionSummary = useMemo(
    () => projectionCounts(projection?.students ?? []),
    [projection],
  );

  const knownStatusCount =
    statusMode === 'projection'
      ? analysis.students.filter((student) => {
          const studentProjection = projectionByCarnet.get(student.carnet);
          return (
            studentProjection !== undefined &&
            studentProjection.status !== 'unknown'
          );
        }).length
      : statusMode === 'outcome'
        ? course.students.filter((student) => student.final_grade !== null).length
        : 0;

  const attendanceByCarnet = useMemo(
    () =>
      new Map(
        (attendance?.students ?? []).map((student) => [student.carnet, student]),
      ),
    [attendance],
  );

  const statusData = useMemo(() => {
    if (statusMode === 'projection') {
      return [
        {
          name: PROJECTION_LABELS.assured,
          value: projectionSummary.assured,
          color: PROJECTION_COLORS.assured,
          key: 'assured',
        },
        {
          name: PROJECTION_LABELS.feasible,
          value: projectionSummary.feasible,
          color: PROJECTION_COLORS.feasible,
          key: 'feasible',
        },
        {
          name: PROJECTION_LABELS.conditional,
          value: projectionSummary.conditional,
          color: PROJECTION_COLORS.conditional,
          key: 'conditional',
        },
        {
          name: PROJECTION_LABELS.risky,
          value: projectionSummary.risky,
          color: PROJECTION_COLORS.risky,
          key: 'risky',
        },
        {
          name: PROJECTION_LABELS.impossible,
          value: projectionSummary.impossible,
          color: PROJECTION_COLORS.impossible,
          key: 'impossible',
        },
        {
          name: PROJECTION_LABELS.unknown,
          value: projectionSummary.unknown,
          color: PROJECTION_COLORS.unknown,
          key: 'unknown',
        },
      ];
    }

    if (statusMode === 'outcome') {
      return [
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
      ];
    }

    return [];
  }, [course.class, projectionSummary, statusMode]);

  const evaluationRoles = useMemo(
    () =>
      new Map(
        (analytics?.evaluations ?? []).map((evaluation) => [
          evaluation.id,
          evaluation.role,
        ]),
      ),
    [analytics],
  );

  const evaluationData = useMemo(
    () =>
      buildEvaluationDistributions(analysis, {
        roleByEvaluationId: evaluationRoles,
      }),
    [analysis, evaluationRoles],
  );

  const statusCount =
    statusMode === 'projection'
      ? projectionSummary.conditional +
        projectionSummary.risky +
        projectionSummary.impossible
      : statusMode === 'outcome'
        ? course.class.failed_count
        : 0;
  const statusLabel =
    statusMode === 'projection'
      ? 'Requieren atención'
      : statusMode === 'outcome'
        ? 'Resultado del curso'
        : '';
  const statusSummary =
    statusMode === 'projection'
      ? `${projectionSummary.assured} asegurados · ${projectionSummary.feasible} asequibles · ${projectionSummary.conditional} condicionales · ${projectionSummary.risky} riesgosos · ${projectionSummary.impossible} imposibles${
          projectionSummary.unknown > 0
            ? ` · ${projectionSummary.unknown} sin datos`
            : ''
        }`
      : statusMode === 'outcome'
        ? `${course.class.approved_count} aprobados · ${course.class.failed_count} reprobados · ${course.class.in_progress_count} en curso`
        : '';

  const attendanceRiskCount = attendance?.class.lost_right_count ?? 0;

  const attention = useMemo<AttentionItem[]>(() => {
    if (statusMode === 'projection') {
      return analysis.students
        .map((student) => {
          const record = attendanceByCarnet.get(student.carnet) ?? null;
          const studentProjection =
            projectionByCarnet.get(student.carnet) ?? null;
          const status: ProjectionStatus = studentProjection?.status ?? 'unknown';
          const right = record?.right ?? 'no_data';
          return {
            carnet: student.carnet,
            name: student.name,
            academicDetail:
              projectionNeedLabel(studentProjection) ??
              'Sin datos para proyectar',
            projectionStatus: status,
            projectionLabel: PROJECTION_LABELS[status],
            attendanceRight: right,
            attendanceDetail:
              record?.pct !== null && record?.pct !== undefined
                ? fmtPercent(record.pct, 1)
                : 'Sin datos',
            sortValue: record?.pct ?? 101,
            projectionOrder: PROJECTION_ORDER[status],
          };
        })
        .filter(
          (student) =>
            isProjectionAttention(student.projectionStatus) ||
            isAttendanceRisk(student.attendanceRight),
        )
        .sort(
          (a, b) =>
            a.projectionOrder - b.projectionOrder ||
            a.sortValue - b.sortValue,
        )
        .slice(0, 10)
        .map(({ sortValue: _sortValue, projectionOrder: _order, ...item }) => item);
    }

    if (statusMode === 'outcome') {
      return course.students
        .map((student) => {
          const record = attendanceByCarnet.get(student.carnet) ?? null;
          const outcome: CourseOutcome = courseOutcomeFromFinal(student.final_grade);
          const right = record?.right ?? student.attendance_right;
          const attendancePct = record?.pct ?? student.attendance_pct;
          return {
            carnet: student.carnet,
            name: student.name,
            academicDetail:
              student.final_grade !== null
                ? `Final ${fmtScore(student.final_grade)}${
                    student.final_is_definitive ? '' : ' prov.'
                  } / 70`
                : 'Sin nota final',
            outcome,
            attendanceRight: right,
            attendanceDetail:
              attendancePct !== null && attendancePct !== undefined
                ? fmtPercent(attendancePct, 1)
                : 'Sin datos',
            sortValue: student.final_grade ?? 101,
          };
        })
        .filter(
          (student) =>
            student.outcome === 'failed' ||
            isAttendanceRisk(student.attendanceRight),
        )
        .sort(
          (a, b) =>
            Number(b.outcome === 'failed') - Number(a.outcome === 'failed') ||
            a.sortValue - b.sortValue,
        )
        .slice(0, 10)
        .map(({ sortValue: _sortValue, ...item }) => item);
    }

    return analysis.students
      .map((student) => {
        const record = attendanceByCarnet.get(student.carnet) ?? null;
        const right = record?.right ?? 'no_data';
        return {
          carnet: student.carnet,
          name: student.name,
          academicDetail: `${partialShortLabel(ordinal)} ${fmtScore(
            student.np,
          )}/${fmtScore(analysis.class.evaluated_total)}`,
          attendanceRight: right,
          attendanceDetail:
            record?.pct !== null && record?.pct !== undefined
              ? fmtPercent(record.pct, 1)
              : 'Sin datos',
          sortValue: record?.pct ?? 101,
        };
      })
      .filter((student) => isAttendanceRisk(student.attendanceRight))
      .sort((a, b) => a.sortValue - b.sortValue)
      .slice(0, 10)
      .map(({ sortValue: _sortValue, ...item }) => item);
  }, [
    analysis.class.evaluated_total,
    analysis.students,
    attendanceByCarnet,
    course.students,
    ordinal,
    projectionByCarnet,
    statusMode,
  ]);

  return {
    applied,
    expectedTotal,
    observedTotal,
    pendingTotal,
    statusMode,
    distribution,
    projectionSummary,
    statusData,
    evaluationData,
    statusCount,
    statusLabel,
    statusSummary,
    knownStatusCount,
    attendanceRiskCount,
    attention,
  };
}
