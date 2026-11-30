import { useMemo } from 'react';

import { fmtPercent, fmtScore } from '@/shared/lib/format';
import { partialShortLabel } from '@/features/classes/lib/format';
import {
  ATTENDANCE_MIN_PCT,
  academicRiskForPhase,
  attendanceRightFromPct,
  isAcademicRisk,
  isAttendanceRisk,
} from '@/features/classes/lib/risk';
import type { AttendanceAnalysis } from '@/features/classes/contracts/attendance';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialAnalysis } from '@/features/classes/contracts/gradebook';
import {
  RISK_COLORS,
  RISK_ORDER,
  bucketize,
  countAcademicRisks,
  shortName,
  type AttentionItem,
} from './overviewData';

export function usePartialOverviewData(
  course: CourseAnalysis,
  analysis: PartialAnalysis,
  attendance: AttendanceAnalysis | null,
  ordinal: 1 | 2,
) {
  const applied = analysis.evaluations.filter((evaluation) => evaluation.applied).length;
  const distribution = useMemo(
    () =>
      bucketize(
        analysis.students.map((student) => student.np),
        analysis.class.declared_total,
      ),
    [analysis],
  );

  const finalByCarnet = useMemo(
    () =>
      new Map(
        course.students.map((student) => [student.carnet, student.final_grade]),
      ),
    [course.students],
  );

  const risks = useMemo(
    () => countAcademicRisks(analysis.students, finalByCarnet, ordinal),
    [analysis.students, finalByCarnet, ordinal],
  );
  const attendanceByCarnet = useMemo(
    () =>
      new Map(
        (attendance?.students ?? []).map((student) => [student.carnet, student]),
      ),
    [attendance],
  );

  const riskData = useMemo(
    () => [
      {
        name: 'Al día',
        value: risks.on_track,
        color: RISK_COLORS.on_track,
        risk: 'on_track' as const,
      },
      {
        name: 'Atención',
        value: risks.attention,
        color: RISK_COLORS.attention,
        risk: 'attention' as const,
      },
      {
        name: 'En riesgo',
        value: risks.at_risk,
        color: RISK_COLORS.at_risk,
        risk: 'at_risk' as const,
      },
      {
        name: 'Riesgo alto',
        value: risks.high_risk,
        color: RISK_COLORS.high_risk,
        risk: 'high_risk' as const,
      },
      {
        name: 'En curso',
        value: risks.no_data,
        color: RISK_COLORS.no_data,
        risk: 'no_data' as const,
      },
    ],
    [risks],
  );

  const evaluationData = useMemo(
    () =>
      analysis.evaluations
        .filter((evaluation) => evaluation.applied)
        .map((evaluation) => {
          const maximo = evaluation.max_score ?? 0;
          const promedio = evaluation.average ?? 0;
          return {
            id: evaluation.id,
            name: shortName(evaluation.name),
            promedio,
            faltante: Math.max(0, maximo - promedio),
            maximo,
          };
        }),
    [analysis],
  );

  const academicRiskCount = risks.attention + risks.at_risk + risks.high_risk;
  const attendanceRiskCount = (attendance?.students ?? []).filter(
    (student) => student.pct !== null && student.pct < ATTENDANCE_MIN_PCT,
  ).length;

  const attention = useMemo<AttentionItem[]>(() => {
    return analysis.students
      .map((student) => {
        const record = attendanceByCarnet.get(student.carnet) ?? null;
        const finalGrade = finalByCarnet.get(student.carnet) ?? null;
        const partialPercent =
          student.status === 'InProgress' ? null : student.progress_pct;
        const risk = academicRiskForPhase(ordinal, partialPercent, finalGrade);
        const right = attendanceRightFromPct(record?.pct);
        return {
          carnet: student.carnet,
          name: student.name,
          academicRisk: risk,
          academicDetail:
            ordinal === 1
              ? `${fmtScore(student.np)}/${fmtScore(
                  analysis.class.declared_total,
                )} · ${fmtPercent(student.progress_pct, 0)}`
              : finalGrade !== null
                ? `${fmtScore(finalGrade)}/70 · ${partialShortLabel(2)} ${fmtPercent(
                    student.progress_pct,
                    0,
                  )}`
                : `${partialShortLabel(2)} ${fmtPercent(
                    student.progress_pct,
                    0,
                  )} · sin nota final`,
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
  }, [analysis, attendanceByCarnet, finalByCarnet, ordinal]);

  return {
    applied,
    distribution,
    risks,
    riskData,
    evaluationData,
    academicRiskCount,
    attendanceRiskCount,
    attention,
  };
}
