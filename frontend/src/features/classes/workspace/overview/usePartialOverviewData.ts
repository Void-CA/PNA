import { useMemo } from 'react';

import { fmtPercent, fmtScore } from '@/shared/lib/format';
import { partialShortLabel } from '@/features/classes/lib/format';
import {
  academicRiskBasisForPhase,
  isAcademicRisk,
  isAttendanceRisk,
  type AcademicRisk,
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
  RISK_COLORS,
  RISK_ORDER,
  bucketize,
  countAcademicRisks,
  type AttentionItem,
} from './overviewData';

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
  const statusMode: 'risk' | 'projection' =
    projection !== null && projection.phase !== 'definitive'
      ? 'projection'
      : 'risk';

  const distribution = useMemo(
    () =>
      bucketize(
        analysis.students
          .filter((student) => !student.in_progress)
          .map((student) => student.performance_pct)
          .filter((value): value is number => value !== null),
        100,
      ),
    [analysis],
  );

  const courseByCarnet = useMemo(
    () => new Map(course.students.map((student) => [student.carnet, student])),
    [course.students],
  );
  const finalByCarnet = useMemo(
    () =>
      new Map(
        course.students.map((student) => [student.carnet, student.final_grade]),
      ),
    [course.students],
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

  const risks = useMemo(
    () => countAcademicRisks(analysis.students, courseByCarnet, ordinal),
    [analysis.students, courseByCarnet, ordinal],
  );
  const projectionSummary = useMemo(
    () => projectionCounts(projection?.students ?? []),
    [projection],
  );

  const finalKnownCount = course.students.filter(
    (student) => student.final_grade !== null,
  ).length;
  const riskBasis: 'partial' | 'final' | 'mixed' =
    ordinal === 1
      ? 'partial'
      : finalKnownCount === 0
        ? 'partial'
        : finalKnownCount === course.students.length
          ? 'final'
          : 'mixed';
  const knownRiskCount = analysis.students.length - risks.no_data;
  const knownStatusCount =
    statusMode === 'projection'
      ? analysis.students.filter((student) => {
          const studentProjection = projectionByCarnet.get(student.carnet);
          return (
            studentProjection !== undefined &&
            studentProjection.status !== 'unknown'
          );
        }).length
      : knownRiskCount;

  const attendanceByCarnet = useMemo(
    () =>
      new Map(
        (attendance?.students ?? []).map((student) => [student.carnet, student]),
      ),
    [attendance],
  );

  const statusData = useMemo(
    () =>
      statusMode === 'projection'
        ? [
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
          ]
        : [
            {
              name: 'Al día',
              value: risks.on_track,
              color: RISK_COLORS.on_track,
              key: 'on_track',
            },
            {
              name: 'Atención',
              value: risks.attention,
              color: RISK_COLORS.attention,
              key: 'attention',
            },
            {
              name: 'Bajo',
              value: risks.at_risk,
              color: RISK_COLORS.at_risk,
              key: 'at_risk',
            },
            {
              name: 'Muy bajo',
              value: risks.high_risk,
              color: RISK_COLORS.high_risk,
              key: 'high_risk',
            },
            {
              name: 'Sin datos',
              value: risks.no_data,
              color: RISK_COLORS.no_data,
              key: 'no_data',
            },
          ],
    [statusMode, projectionSummary, risks],
  );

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

  const academicRiskCount = risks.attention + risks.at_risk + risks.high_risk;
  const statusCount =
    statusMode === 'projection'
      ? projectionSummary.conditional +
        projectionSummary.risky +
        projectionSummary.impossible
      : academicRiskCount;
  const statusLabel =
    statusMode === 'projection' ? 'Proyección' : 'Rendimiento';
  const statusSummary =
    statusMode === 'projection'
      ? `${projectionSummary.assured} asegurados · ${projectionSummary.feasible} asequibles · ${projectionSummary.conditional} condicionales · ${projectionSummary.risky} riesgosos · ${projectionSummary.impossible} imposibles${
          projectionSummary.unknown > 0
            ? ` · ${projectionSummary.unknown} sin datos`
            : ''
        }`
      : `${risks.attention} atención · ${
          risks.at_risk + risks.high_risk
        } con rendimiento bajo`;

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
          const mappedRisk: AcademicRisk =
            status === 'impossible' || status === 'risky'
              ? 'high_risk'
              : status === 'conditional'
                ? 'at_risk'
                : 'no_data';
          return {
            carnet: student.carnet,
            name: student.name,
            academicRisk: mappedRisk,
            academicRiskBasis: null,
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

    return analysis.students
      .map((student) => {
        const record = attendanceByCarnet.get(student.carnet) ?? null;
        const finalGrade = finalByCarnet.get(student.carnet) ?? null;
        const courseStudent = courseByCarnet.get(student.carnet) ?? null;
        const partialPercent = student.in_progress
          ? null
          : student.performance_pct;
        const risk =
          ordinal === 2 && finalGrade !== null
            ? (courseStudent?.risk ?? student.risk)
            : student.risk;
        const basis = academicRiskBasisForPhase(ordinal, finalGrade);
        const partialDetail =
          partialPercent === null
            ? `${partialShortLabel(ordinal)} sin notas`
            : `${partialShortLabel(ordinal)} ${fmtPercent(partialPercent, 0)}`;
        const right = record?.right ?? 'no_data';
        return {
          carnet: student.carnet,
          name: student.name,
          academicRisk: risk,
          academicRiskBasis: basis,
          academicDetail:
            ordinal === 1
              ? partialPercent === null
                ? partialDetail
                : `${fmtScore(student.np)}/${fmtScore(
                    analysis.class.evaluated_total,
                  )} · ${fmtPercent(partialPercent, 0)}`
              : finalGrade !== null
                ? `${fmtScore(finalGrade)}/70 · ${partialDetail}`
                : `${partialDetail} · rendimiento del parcial`,
          attendanceRight: right,
          attendanceDetail:
            record?.pct !== null && record?.pct !== undefined
              ? fmtPercent(record.pct, 1)
              : 'Sin datos',
          sortValue: record?.pct ?? 101,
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
  }, [
    analysis.students,
    attendanceByCarnet,
    finalByCarnet,
    ordinal,
    projectionByCarnet,
    statusMode,
    expectedTotal,
  ]);

  return {
    applied,
    expectedTotal,
    observedTotal,
    pendingTotal,
    statusMode,
    distribution,
    risks,
    projectionSummary,
    statusData,
    evaluationData,
    academicRiskCount,
    statusCount,
    statusLabel,
    statusSummary,
    knownRiskCount,
    knownStatusCount,
    riskBasis,
    attendanceRiskCount,
    attention,
  };
}
