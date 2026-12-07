import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';

import type {
  ClassAnalytics,
  ClassProjection,
  EvaluationRole,
  PartialEvaluationAnalytics,
  ProjectionStatus,
} from '@/features/classes/contracts/analytics';
import type { AttendanceAnalysis } from '@/features/classes/contracts/attendance';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { EvaluationKind } from '@/features/classes/contracts/gradebook';
import type {
  DistributionState,
  EvaluationDistribution,
  MaxConfidence,
} from '@/features/classes/lib/evaluationDistribution';
import type { CourseOutcome } from '@/features/classes/lib/risk';
import {
  ATTENDANCE_MIN_PCT,
  courseOutcomeFromFinal,
} from '@/features/classes/lib/risk';
import {
  PROJECTION_COLORS,
  PROJECTION_LABELS,
  commonRemainingRange,
  fmtRemainingRange,
  isProjectionAttention,
  projectionCounts,
  projectionNeedLabel,
} from '@/features/classes/lib/projection';
import { partialLabel } from '@/features/classes/lib/format';
import { buildEvaluationDistributions } from '@/features/classes/lib/evaluationDistribution';
import { OUTCOME_COLORS, bucketize } from '@/features/classes/workspace/overview/overviewData';

import type { KpiItem } from '../pdf/layout';
import { hexToRgb, type RGB, type Tone } from '../pdf/theme';

export type PartialStatus = 'closed' | 'open' | 'missing';

export interface BandRow {
  label: string;
  count: number;
  pct: number;
}

export interface Segment {
  label: string;
  value: number;
  pct: number;
  color: RGB;
  displayValue: string;
}

export interface PartialSummary {
  ordinal: 1 | 2;
  label: string;
  shortLabel: string;
  hasData: boolean;
  status: PartialStatus;
  average: number | null;
  evaluatedTotal: number;
  plannedTotal: number;
  pendingTotal: number | null;
  appliedCount: number;
  evaluationCount: number;
  attendancePct: number | null;
  lostRightCount: number | null;
}

export interface EvaluationReportRow {
  ordinal: 1 | 2;
  id: string;
  name: string;
  kind: EvaluationKind;
  role: EvaluationRole;
  weight: number | null;
  maxScore: number | null;
  maxConfidence: MaxConfidence;
  meanPct: number | null;
  medianPct: number | null;
  deviationPct: number | null;
  validCount: number;
  observedCount: number;
  missingCount: number;
  state: DistributionState;
  status: string;
  tone: Tone;
  applied: boolean;
  allZero: boolean;
}

export interface DeltaSummary {
  improved: number;
  same: number;
  dropped: number;
  averageDelta: number | null;
  total: number;
}

export interface AttentionRow {
  carnet: string;
  name: string;
  reasons: string[];
  tone: Tone;
  detail: string;
}

export interface SessionPoint {
  label: string;
  date: string | null;
  pct: number | null;
  held: boolean;
  present: number;
  absent: number;
  justified: number;
  notRecorded: number;
}

export interface AttendanceSummaryRow {
  ordinal: 1 | 2;
  label: string;
  sessions: number;
  held: number;
  overallPct: number | null;
  preserved: number;
  lost: number;
  noData: number;
}

export interface AttendanceReportData {
  ordinal: 1 | 2;
  summary: AttendanceSummaryRow;
  sessions: SessionPoint[];
}

export interface CaveatFlags {
  provisional: boolean;
  missingPartial: 1 | 2 | null;
  inferredMax: boolean;
  allZero: boolean;
  officialFinal: boolean;
  computedFinal: boolean;
  finalDiscrepancy: boolean;
  noAttendance: boolean;
  noProjection: boolean;
}

export interface ProgramCount {
  label: string;
  count: number;
}

export interface ExecutiveReportData {
  title: string;
  metadataLine: string;
  period: string | null;
  courseCode: string | null;
  group: string | null;
  program: string | null;
  generatedAt: string;
  kpis: KpiItem[];
  narrative: string[];
  bands: BandRow[];
  bandTotal: number;
  outcome: Segment[];
  outcomeTotal: number;
  projection: Segment[];
  projectionTotal: number;
  projectionRemaining: string | null;
  projectionAttentionCount: number;
  partials: [PartialSummary, PartialSummary];
  evaluationRows: EvaluationReportRow[];
  evaluationChart: EvaluationReportRow[];
  evaluationNotes: string[];
  delta: DeltaSummary;
  attendance: [AttendanceReportData | null, AttendanceReportData | null];
  attendanceKpis: KpiItem[];
  attention: AttentionRow[];
  attentionTotal: number;
  caveats: CaveatFlags;
  programBreakdown: ProgramCount[];
  averageFinal: number | null;
  finalsDefinitive: boolean;
}

export function buildBands(course: CourseAnalysis): {
  bands: BandRow[];
  total: number;
} {
  const values = course.students
    .map((student) => student.final_grade)
    .filter((value): value is number => value !== null);
  const raw = bucketize(values, 100);

  return {
    bands: raw.map((band) => ({
      label: band.label,
      count: band.count,
      pct: values.length > 0 ? (band.count / values.length) * 100 : 0,
    })),
    total: values.length,
  };
}

export function buildOutcome(course: CourseAnalysis): {
  segments: Segment[];
  total: number;
} {
  const total = course.class.student_count;
  const items = [
    {
      label: 'Aprobados',
      value: course.class.approved_count,
      color: hexToRgb(OUTCOME_COLORS.approved),
    },
    {
      label: 'Reprobados',
      value: course.class.failed_count,
      color: hexToRgb(OUTCOME_COLORS.failed),
    },
    {
      label: 'En curso',
      value: course.class.in_progress_count,
      color: hexToRgb(OUTCOME_COLORS.in_progress),
    },
  ];

  return {
    segments: items.map((item) => {
      const pct = total > 0 ? (item.value / total) * 100 : 0;
      return {
        ...item,
        pct,
        displayValue: `${item.label} ${item.value} (${fmtPercent(pct, 0)})`,
      };
    }),
    total,
  };
}

export function buildProjection(projection: ClassProjection | null): {
  segments: Segment[];
  total: number;
  remaining: string | null;
  attentionCount: number;
} {
  if (!projection || projection.students.length === 0) {
    return { segments: [], total: 0, remaining: null, attentionCount: 0 };
  }

  const counts = projectionCounts(projection.students);
  const total = projection.students.length;
  const order: ProjectionStatus[] = [
    'definitive',
    'assured',
    'feasible',
    'conditional',
    'risky',
    'impossible',
    'unknown',
  ];
  const segments = order
    .filter((status) => status !== 'definitive' || counts.definitive > 0)
    .filter((status) =>
      projection.phase === 'definitive' ? status === 'definitive' : true,
    )
    .map((status) => {
      const value = counts[status];
      const pct = total > 0 ? (value / total) * 100 : 0;
      return {
        label: PROJECTION_LABELS[status],
        value,
        pct,
        color: hexToRgb(PROJECTION_COLORS[status]),
        displayValue: `${PROJECTION_LABELS[status]} ${value} (${fmtPercent(
          pct,
          0,
        )})`,
      };
    });
  const range = commonRemainingRange(projection.students);

  return {
    segments,
    total,
    remaining: range ? fmtRemainingRange(range.min, range.max) : null,
    attentionCount:
      counts.conditional + counts.risky + counts.impossible,
  };
}

export function buildPartialSummaries(
  course: CourseAnalysis,
  analytics: ClassAnalytics | null,
): [PartialSummary, PartialSummary] {
  return [
    buildPartialSummary(course, 1, analytics),
    buildPartialSummary(course, 2, analytics),
  ];
}

function buildPartialSummary(
  course: CourseAnalysis,
  ordinal: 1 | 2,
  analytics: ClassAnalytics | null,
): PartialSummary {
  const partial = ordinal === 1 ? course.partial1 : course.partial2;
  const analyticsPartial =
    ordinal === 1 ? analytics?.partial1 ?? null : analytics?.partial2 ?? null;
  const attendance =
    ordinal === 1 ? course.attendance1 : course.attendance2;
  const hasData = partial !== null;
  const plannedTotal =
    analyticsPartial?.planned_total ?? partial?.class.declared_total ?? 100;
  const evaluatedTotal =
    analyticsPartial?.evaluated_weight ?? partial?.class.evaluated_total ?? 0;
  const pendingTotal =
    analyticsPartial?.pending_weight ??
    (hasData ? Math.max(0, plannedTotal - evaluatedTotal) : null);
  const status: PartialStatus = !hasData
    ? 'missing'
    : (analyticsPartial?.status ??
      (course.class.finals_are_definitive ? 'closed' : 'open'));

  return {
    ordinal,
    label: partialLabel(ordinal),
    shortLabel: ordinal === 1 ? 'P1' : 'P2',
    hasData,
    status,
    average: partial?.class.overall_average ?? null,
    evaluatedTotal,
    plannedTotal,
    pendingTotal,
    appliedCount:
      partial?.evaluations.filter((evaluation) => evaluation.applied).length ??
      0,
    evaluationCount: partial?.evaluations.length ?? 0,
    attendancePct: attendance?.class.overall_pct ?? null,
    lostRightCount: attendance?.class.lost_right_count ?? null,
  };
}

export function buildEvaluationRows(
  course: CourseAnalysis,
  analytics: ClassAnalytics | null,
): EvaluationReportRow[] {
  const rows: EvaluationReportRow[] = [];

  for (const ordinal of [1, 2] as const) {
    const partial = ordinal === 1 ? course.partial1 : course.partial2;
    if (!partial) continue;

    const analyticsPartial: PartialEvaluationAnalytics | null =
      ordinal === 1 ? analytics?.partial1 ?? null : analytics?.partial2 ?? null;
    const roles = new Map(
      (analyticsPartial?.evaluations ?? []).map((evaluation) => [
        evaluation.id,
        evaluation.role,
      ]),
    );
    const distributions = buildEvaluationDistributions(partial, {
      roleByEvaluationId: roles,
    });

    for (const distribution of distributions) {
      const status = evaluationStatus(distribution);
      rows.push({
        ordinal,
        id: distribution.id,
        name: distribution.name,
        kind: distribution.kind,
        role: distribution.role,
        weight: distribution.weightPercent,
        maxScore: distribution.maxScore,
        maxConfidence: distribution.maxConfidence,
        meanPct: distribution.meanPct,
        medianPct: distribution.medianPct,
        deviationPct: distribution.deviationPct,
        validCount: distribution.diagnostics.validCount,
        observedCount: distribution.diagnostics.observedCount,
        missingCount: distribution.diagnostics.missingCount,
        state: distribution.state,
        status: status.label,
        tone: status.tone,
        applied:
          distribution.state !== 'all_zero' &&
          distribution.state !== 'no_numeric_data',
        allZero: distribution.state === 'all_zero',
      });
    }
  }

  return rows;
}

function evaluationStatus(distribution: EvaluationDistribution): {
  label: string;
  tone: Tone;
} {
  if (distribution.role === 'component') {
    return { label: 'Componente', tone: 'slate' };
  }
  if (distribution.state === 'all_zero') {
    return { label: 'No realizada', tone: 'amber' };
  }
  if (distribution.state === 'max_unknown') {
    return { label: 'Sin máximo', tone: 'slate' };
  }
  if (distribution.state === 'no_numeric_data') {
    return { label: 'Sin notas', tone: 'slate' };
  }
  return { label: 'Aplicada', tone: 'emerald' };
}

export function buildEvaluationChart(
  rows: EvaluationReportRow[],
): EvaluationReportRow[] {
  return rows
    .filter(
      (row) =>
        row.role === 'instrument' &&
        row.meanPct !== null &&
        row.state !== 'all_zero' &&
        row.state !== 'max_unknown' &&
        row.state !== 'no_numeric_data',
    )
    .sort((left, right) => (left.meanPct ?? 0) - (right.meanPct ?? 0))
    .slice(0, 10);
}

export function buildEvaluationNotes(
  rows: EvaluationReportRow[],
): string[] {
  const notes: string[] = [];

  if (rows.length === 0) {
    notes.push('Sin evaluaciones registradas.');
  }
  if (rows.some((row) => row.maxConfidence === 'inferred')) {
    notes.push('* Máximo inferido del mejor puntaje observado.');
  }
  if (rows.some((row) => row.allZero)) {
    notes.push(
      'Las evaluaciones con todos los puntajes en 0 se marcan como no realizadas; confirma en la fuente antes de interpretarlas.',
    );
  }
  if (rows.some((row) => row.role === 'component')) {
    notes.push('Los componentes se excluyen del promedio por evaluación.');
  }
  if (rows.some((row) => row.state === 'insufficient')) {
    notes.push(
      'La muestra de algunas evaluaciones es insuficiente para un histograma estable; el promedio se muestra como referencia.',
    );
  }
  if (rows.length > 10) {
    notes.push(
      'El gráfico muestra las 10 evaluaciones con menor promedio; la tabla incluye todas.',
    );
  }
  if (rows.length > 0) {
    notes.push(
      'Prom. % = promedio de la evaluación como porcentaje del máximo.',
    );
  }

  return notes;
}

export function buildDelta(course: CourseAnalysis): DeltaSummary {
  const deltas = course.students
    .filter(
      (student) => student.np1 !== null && student.np2 !== null,
    )
    .map(
      (student) => (student.np2 as number) - (student.np1 as number),
    );

  return {
    improved: deltas.filter((delta) => delta > 0).length,
    same: deltas.filter((delta) => Math.abs(delta) < 1e-9).length,
    dropped: deltas.filter((delta) => delta < 0).length,
    averageDelta:
      deltas.length > 0
        ? deltas.reduce((sum, delta) => sum + delta, 0) / deltas.length
        : null,
    total: deltas.length,
  };
}

export function buildAttendance(
  analysis: AttendanceAnalysis | null,
  ordinal: 1 | 2,
): AttendanceReportData | null {
  if (!analysis) return null;

  return {
    ordinal,
    summary: {
      ordinal,
      label: partialLabel(ordinal),
      sessions: analysis.class.session_count,
      held: analysis.class.held_sessions,
      overallPct: analysis.class.overall_pct,
      preserved: analysis.students.filter(
        (student) => student.right === 'preserved',
      ).length,
      lost: analysis.class.lost_right_count,
      noData: analysis.students.filter(
        (student) => student.right === 'no_data',
      ).length,
    },
    sessions: analysis.sessions.map((session) => {
      const recorded =
        session.present +
        session.absent +
        session.justified +
        session.other;
      return {
        label: session.label,
        date: session.date,
        pct: recorded > 0 ? (session.present / recorded) * 100 : null,
        held: session.held,
        present: session.present,
        absent: session.absent,
        justified: session.justified,
        notRecorded: session.not_recorded,
      };
    }),
  };
}

function overallAttendancePct(
  attendance: [AttendanceReportData | null, AttendanceReportData | null],
): number | null {
  const entries = attendance.filter(
    (item): item is AttendanceReportData =>
      item !== null && item.summary.overallPct !== null,
  );
  if (entries.length === 0) return null;

  const totalSessions = entries.reduce(
    (sum, item) => sum + item.summary.sessions,
    0,
  );
  if (totalSessions <= 0) {
    return (
      entries.reduce(
        (sum, item) => sum + (item.summary.overallPct ?? 0),
        0,
      ) / entries.length
    );
  }

  return (
    entries.reduce(
      (sum, item) =>
        sum + (item.summary.overallPct ?? 0) * item.summary.sessions,
      0,
    ) / totalSessions
  );
}

export function buildAttendanceKpis(
  course: CourseAnalysis,
  attendance: [AttendanceReportData | null, AttendanceReportData | null],
): KpiItem[] {
  const first = attendance[0]?.summary.overallPct ?? null;
  const second = attendance[1]?.summary.overallPct ?? null;
  const held = attendance.reduce(
    (sum, item) => sum + (item?.summary.held ?? 0),
    0,
  );
  const sessions = attendance.reduce(
    (sum, item) => sum + (item?.summary.sessions ?? 0),
    0,
  );
  const lost = course.class.attendance_right_lost_count;

  return [
    {
      label: 'Asistencia P1',
      value: fmtPercent(first, 0),
      hint: first === null ? 'sin datos' : `mínimo ${ATTENDANCE_MIN_PCT}%`,
      tone:
        first === null
          ? 'slate'
          : first >= ATTENDANCE_MIN_PCT
            ? 'emerald'
            : 'amber',
    },
    {
      label: 'Asistencia P2',
      value: fmtPercent(second, 0),
      hint: second === null ? 'sin datos' : `mínimo ${ATTENDANCE_MIN_PCT}%`,
      tone:
        second === null
          ? 'slate'
          : second >= ATTENDANCE_MIN_PCT
            ? 'emerald'
            : 'amber',
    },
    {
      label: 'Sesiones realizadas',
      value: `${held}/${sessions}`,
      hint: 'sesiones con registro',
      tone: 'accent',
    },
    {
      label: 'Sin derecho a examen',
      value: String(lost),
      hint: `mínimo ${ATTENDANCE_MIN_PCT}% por parcial`,
      tone: lost > 0 ? 'rose' : 'emerald',
    },
  ];
}

export function buildKpis(
  course: CourseAnalysis,
  finalKnown: number,
  attendance: [AttendanceReportData | null, AttendanceReportData | null],
): KpiItem[] {
  const total = course.class.student_count;
  const pct = (value: number) => (total > 0 ? (value / total) * 100 : 0);
  const first = attendance[0]?.summary.overallPct ?? null;
  const second = attendance[1]?.summary.overallPct ?? null;
  const overallAttendance = overallAttendancePct(attendance);
  const lost = course.class.attendance_right_lost_count;

  return [
    {
      label: 'Estudiantes',
      value: String(total),
      hint: 'matriculados en el grupo',
      tone: 'accent',
    },
    {
      label: course.class.finals_are_definitive
        ? 'Promedio final'
        : 'Promedio acumulado',
      value: fmtNumber(course.class.average_final, 1),
      hint: course.class.finals_are_definitive
        ? 'de los dos parciales'
        : `${finalKnown} de ${total} con nota final`,
      tone: 'accent',
    },
    {
      label: 'Aprobados',
      value: String(course.class.approved_count),
      hint: `${fmtPercent(pct(course.class.approved_count), 0)} del grupo`,
      tone: 'emerald',
    },
    {
      label: 'Reprobados',
      value: String(course.class.failed_count),
      hint: `${fmtPercent(pct(course.class.failed_count), 0)} del grupo`,
      tone: 'rose',
    },
    {
      label: 'En curso',
      value: String(course.class.in_progress_count),
      hint: `${fmtPercent(pct(course.class.in_progress_count), 0)} del grupo`,
      tone: 'slate',
    },
    {
      label: 'Cobertura de nota final',
      value: `${finalKnown}/${total}`,
      hint: `${course.class.in_progress_count} en curso`,
      tone: 'sky',
    },
    {
      label: 'Asistencia general',
      value: fmtPercent(overallAttendance, 0),
      hint: `P1 ${fmtPercent(first, 0)} · P2 ${fmtPercent(second, 0)}`,
      tone:
        overallAttendance === null
          ? 'slate'
          : overallAttendance >= ATTENDANCE_MIN_PCT
            ? 'emerald'
            : 'amber',
    },
    {
      label: 'Sin derecho a examen',
      value: String(lost),
      hint: `mínimo ${ATTENDANCE_MIN_PCT}% por parcial`,
      tone: lost > 0 ? 'rose' : 'emerald',
    },
  ];
}

export function buildAttention(
  course: CourseAnalysis,
  projection: ClassProjection | null,
): { rows: AttentionRow[]; total: number } {
  const projected = new Map(
    (projection?.students ?? []).map((student) => [student.carnet, student]),
  );

  const rows = course.students
    .map(
      (
        student,
      ): (AttentionRow & {
        severity: number;
        sortFinal: number;
      }) | null => {
        const reasons: string[] = [];
        let tone: Tone = 'slate';
        let severity = 0;

        const outcome: CourseOutcome = courseOutcomeFromFinal(
          student.final_grade,
        );
        if (outcome === 'failed') {
          reasons.push('Reprobado');
          tone = 'rose';
          severity = 4;
        }
        if (student.attendance_right === 'lost') {
          reasons.push('Sin derecho');
          tone = 'rose';
          severity = Math.max(severity, 3.5);
        }

        const studentProjection = projected.get(student.carnet);
        if (
          studentProjection &&
          isProjectionAttention(studentProjection.status)
        ) {
          const label =
            studentProjection.status === 'impossible'
              ? 'Proyección imposible'
              : studentProjection.status === 'risky'
                ? 'Proyección riesgosa'
                : 'Proyección condicional';
          reasons.push(label);

          if (studentProjection.status === 'impossible') {
            tone = 'rose';
            severity = Math.max(severity, 3);
          } else if (studentProjection.status === 'risky') {
            if (tone === 'slate') tone = 'orange';
            severity = Math.max(severity, 2.5);
          } else {
            if (tone === 'slate') tone = 'amber';
            severity = Math.max(severity, 2);
          }
        }

        if (reasons.length === 0) return null;

        const detail = [
          student.final_grade !== null
            ? `Final ${fmtScore(student.final_grade)}${
                student.final_is_definitive ? '' : ' prov.'
              }`
            : null,
          student.attendance_pct !== null
            ? `Asistencia ${fmtPercent(student.attendance_pct, 0)}`
            : null,
          studentProjection && isProjectionAttention(studentProjection.status)
            ? projectionNeedLabel(studentProjection)
            : null,
        ]
          .filter(Boolean)
          .join(' · ');

        return {
          carnet: student.carnet,
          name: student.name,
          reasons,
          tone,
          detail,
          severity,
          sortFinal: student.final_grade ?? 101,
        };
      },
    )
    .filter(
      (
        row,
      ): row is AttentionRow & { severity: number; sortFinal: number } =>
        row !== null,
    )
    .sort(
      (left, right) =>
        right.severity - left.severity ||
        left.sortFinal - right.sortFinal ||
        left.name.localeCompare(right.name),
    );

  return {
    rows: rows.map(
      ({ severity: _severity, sortFinal: _sortFinal, ...row }) => row,
    ),
    total: rows.length,
  };
}

export function buildCaveats(
  course: CourseAnalysis,
  projection: ClassProjection | null,
  evaluationRows: EvaluationReportRow[],
): CaveatFlags {
  const missingPartial: 1 | 2 | null = !course.partial1
    ? 1
    : !course.partial2
      ? 2
      : null;

  return {
    provisional: !course.class.finals_are_definitive,
    missingPartial,
    inferredMax: evaluationRows.some(
      (row) => row.maxConfidence === 'inferred',
    ),
    allZero: evaluationRows.some((row) => row.allZero),
    officialFinal: course.students.some(
      (student) => student.final_source === 'official',
    ),
    computedFinal: course.students.some(
      (student) => student.final_source === 'computed',
    ),
    finalDiscrepancy: course.students.some(
      (student) =>
        student.final_discrepancy !== null &&
        Math.abs(student.final_discrepancy) > 0.001,
    ),
    noAttendance: !course.attendance1 && !course.attendance2,
    noProjection: !projection || projection.students.length === 0,
  };
}

export function buildProgramBreakdown(
  course: CourseAnalysis,
): ProgramCount[] {
  const counts = new Map<string, number>();
  for (const student of course.students) {
    if (!student.program) continue;
    counts.set(student.program, (counts.get(student.program) ?? 0) + 1);
  }
  if (counts.size <= 1) return [];

  const sorted = [...counts.entries()].sort((left, right) => right[1] - left[1]);
  const top = sorted.slice(0, 4).map(([label, count]) => ({ label, count }));
  const rest = sorted.slice(4).reduce((sum, [, count]) => sum + count, 0);
  if (rest > 0) top.push({ label: 'Otros', count: rest });
  return top;
}

export function buildNarrative(
  course: CourseAnalysis,
  options: {
    finalKnown: number;
    attendance: [AttendanceReportData | null, AttendanceReportData | null];
    projection: { attentionCount: number };
    caveats: CaveatFlags;
  },
): string[] {
  const total = course.class.student_count;
  const pct = (value: number) => (total > 0 ? (value / total) * 100 : 0);
  const sentences: string[] = [];

  if (options.finalKnown > 0) {
    sentences.push(
      `El grupo tiene ${total} estudiantes: ${course.class.approved_count} aprobaron (${fmtPercent(
        pct(course.class.approved_count),
        0,
      )}), ${course.class.failed_count} reprobaron (${fmtPercent(
        pct(course.class.failed_count),
        0,
      )}) y ${course.class.in_progress_count} siguen en curso (${fmtPercent(
        pct(course.class.in_progress_count),
        0,
      )}).`,
    );
  } else {
    sentences.push(
      `El grupo tiene ${total} estudiantes. Todavía no hay nota final suficiente para clasificar el resultado del curso.`,
    );
  }

  if (course.class.average_final !== null) {
    sentences.push(
      `El ${
        course.class.finals_are_definitive
          ? 'promedio final'
          : 'promedio acumulado'
      } es ${fmtNumber(course.class.average_final, 1)}.`,
    );
  }

  const overall = overallAttendancePct(options.attendance);
  if (overall !== null) {
    const lost = course.class.attendance_right_lost_count;
    sentences.push(
      `La asistencia general es ${fmtPercent(overall, 0)}${
        lost > 0 ? `; ${lost} estudiantes perdieron el derecho a examen` : ''
      }.`,
    );
  } else {
    sentences.push('No hay asistencia registrada.');
  }

  if (options.projection.attentionCount > 0) {
    sentences.push(
      `La proyección ubica a ${options.projection.attentionCount} estudiantes en situación de atención (condicional, riesgosa o imposible).`,
    );
  }

  if (options.caveats.provisional) {
    sentences.push(
      `Los resultados son provisionales${
        options.caveats.missingPartial
          ? `: falta el ${partialLabel(
              options.caveats.missingPartial,
            ).toLowerCase()}`
          : ''
      }.`,
    );
  }

  return sentences.slice(0, 5);
}

function formatGeneratedAt(date: Date): string {
  return date.toLocaleString('es-NI', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildExecutiveReportData(
  course: CourseAnalysis,
  projection: ClassProjection | null,
  analytics: ClassAnalytics | null,
): ExecutiveReportData {
  const bandResult = buildBands(course);
  const outcomeResult = buildOutcome(course);
  const projectionResult = buildProjection(projection);
  const partials = buildPartialSummaries(course, analytics);
  const evaluationRows = buildEvaluationRows(course, analytics);
  const evaluationChart = buildEvaluationChart(evaluationRows);
  const delta = buildDelta(course);
  const attendance: [
    AttendanceReportData | null,
    AttendanceReportData | null,
  ] = [
    buildAttendance(course.attendance1, 1),
    buildAttendance(course.attendance2, 2),
  ];
  const attentionResult = buildAttention(course, projection);
  const caveats = buildCaveats(course, projection, evaluationRows);
  const finalKnown = course.students.filter(
    (student) => student.final_grade !== null,
  ).length;
  const metadata = course.metadata;

  return {
    title:
      metadata.course_name ?? metadata.course_code ?? 'Clase sin nombre',
    metadataLine: [
      metadata.period,
      metadata.course_code,
      metadata.group_label,
      metadata.year_label,
      metadata.program_label,
    ]
      .filter(Boolean)
      .join(' · '),
    period: metadata.period,
    courseCode: metadata.course_code,
    group: metadata.group_label,
    program: metadata.program_label,
    generatedAt: formatGeneratedAt(new Date()),
    kpis: buildKpis(course, finalKnown, attendance),
    narrative: buildNarrative(course, {
      finalKnown,
      attendance,
      projection: projectionResult,
      caveats,
    }),
    bands: bandResult.bands,
    bandTotal: bandResult.total,
    outcome: outcomeResult.segments,
    outcomeTotal: outcomeResult.total,
    projection: projectionResult.segments,
    projectionTotal: projectionResult.total,
    projectionRemaining: projectionResult.remaining,
    projectionAttentionCount: projectionResult.attentionCount,
    partials,
    evaluationRows,
    evaluationChart,
    evaluationNotes: buildEvaluationNotes(evaluationRows),
    delta,
    attendance,
    attendanceKpis: buildAttendanceKpis(course, attendance),
    attention: attentionResult.rows.slice(0, 10),
    attentionTotal: attentionResult.total,
    caveats,
    programBreakdown: buildProgramBreakdown(course),
    averageFinal: course.class.average_final,
    finalsDefinitive: course.class.finals_are_definitive,
  };
}
