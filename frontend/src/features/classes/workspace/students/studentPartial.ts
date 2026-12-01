import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';
import { formatDelta } from '@/shared/lib/metrics';
import {
  gradeValueMax,
  gradeValueScore,
  partialLabel,
} from '@/features/classes/lib/format';
import {
  academicRiskBasisForPhase,
  academicRiskLabel,
  attendanceRightShortLabel,
  type AcademicRisk,
  type AcademicRiskBasis,
  type AttendanceRight,
} from '@/features/classes/lib/risk';
import type { AttendanceAnalysis, AttendanceStudentSummary } from '@/features/classes/contracts/attendance';
import type {
  PartialEvaluationAnalytics,
  StudentConsistency,
} from '@/features/classes/contracts/analytics';
import type { ClassDetail, PartialInfo } from '@/features/classes/contracts/class';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type {
  PartialAnalysis,
  StudentPartialSummary,
} from '@/features/classes/contracts/gradebook';

export type PartialOrdinal = 1 | 2;

export interface PartialEvaluationStats {
  applied: number;
  total: number;
  /** Evaluaciones aplicadas con algún registro de este estudiante. */
  recorded: number;
  /** Evaluaciones aplicadas sin registro de este estudiante. */
  pending: number;
  best: { id: string; name: string; pct: number } | null;
  worst: { id: string; name: string; pct: number } | null;
}

export interface StudentPartialView {
  ordinal: PartialOrdinal;
  label: string;
  partial: PartialAnalysis | null;
  student: StudentPartialSummary | null;
  info: PartialInfo | null;
  attendance: AttendanceAnalysis | null;
  attendanceStudent: AttendanceStudentSummary | null;
  analytics: PartialEvaluationAnalytics | null;
  consistency: StudentConsistency | null;
  stats: PartialEvaluationStats;
  risk: AcademicRisk;
  riskBasis: AcademicRiskBasis | null;
  right: AttendanceRight;
  status: 'closed' | 'open' | 'unknown';
  expectedTotal: number;
  hasGrades: boolean;
  hasAttendance: boolean;
  studentInGrades: boolean;
  studentInAttendance: boolean;
  hasAppliedEvaluations: boolean;
  hasStudentScores: boolean;
}

export type ComparisonTone = 'positive' | 'warning' | 'negative' | 'muted';

export interface ComparisonCell {
  text: string;
  hint?: string;
  tone?: ComparisonTone;
}

export interface ComparisonRow {
  id: string;
  label: string;
  first: ComparisonCell;
  second: ComparisonCell;
  change: ComparisonCell | null;
}

export interface StudentComparison {
  rows: ComparisonRow[];
  hasAnyData: boolean;
}

/**
 * Separa lo que hizo el curso de lo que entregó este estudiante.
 *
 * `applied` cuenta las evaluaciones que el curso puso en juego; `recorded` y
 * `pending` miran solo las notas del estudiante dentro de esas evaluaciones.
 * Una evaluación que el curso todavía no aplicó no es una entrega pendiente
 * del estudiante.
 */
export function collectPartialStats(
  partial: PartialAnalysis | null,
  student: StudentPartialSummary | null,
): PartialEvaluationStats {
  const total = partial?.evaluations.length ?? 0;
  const empty: PartialEvaluationStats = {
    applied: 0,
    total,
    recorded: 0,
    pending: 0,
    best: null,
    worst: null,
  };
  if (!partial || !student) return empty;

  let applied = 0;
  let recorded = 0;
  let pending = 0;
  let best: PartialEvaluationStats['best'] = null;
  let worst: PartialEvaluationStats['worst'] = null;

  partial.evaluations.forEach((evaluation, index) => {
    if (!evaluation.applied) return;

    applied += 1;
    const grade = student.grades[index];
    if (!grade || grade.status === 'not_recorded') {
      pending += 1;
      return;
    }

    recorded += 1;
    const score = gradeValueScore(grade);
    if (score === null) return;

    const max = evaluation.max_score ?? gradeValueMax(grade) ?? 100;
    const denominator = max > 0 ? max : 100;
    const pct = (score / denominator) * 100;
    const item = { id: evaluation.id, name: evaluation.name, pct };
    if (!best || pct > best.pct) best = item;
    if (!worst || pct < worst.pct) worst = item;
  });

  return { applied, total, recorded, pending, best, worst };
}

export function buildPartialView(
  course: CourseAnalysis,
  detail: ClassDetail | null,
  carnet: string,
  ordinal: PartialOrdinal,
): StudentPartialView {
  const partial = ordinal === 1 ? course.partial1 : course.partial2;
  const attendance = ordinal === 1 ? course.attendance1 : course.attendance2;
  const info = detail?.partials.find((item) => item.ordinal === ordinal) ?? null;
  const student = partial?.students.find((item) => item.carnet === carnet) ?? null;
  const attendanceStudent =
    attendance?.students.find((item) => item.carnet === carnet) ?? null;
  const courseStudent = course.students.find((item) => item.carnet === carnet) ?? null;
  const analytics =
    (ordinal === 1 ? detail?.analytics.partial1 : detail?.analytics.partial2) ??
    null;
  const consistency =
    analytics?.consistency.find((item) => item.carnet === carnet) ?? null;
  const expectedTotal = info?.expected_total ?? partial?.class.declared_total ?? 100;
  const risk =
    ordinal === 2 && courseStudent?.final_grade !== null
      ? (courseStudent?.risk ?? student?.risk ?? 'no_data')
      : (student?.risk ?? 'no_data');
  const riskBasis = academicRiskBasisForPhase(
    ordinal,
    courseStudent?.final_grade ?? null,
  );
  const hasStudentScores = student
    ? (partial?.evaluations.some(
        (evaluation, index) =>
          evaluation.applied &&
          gradeValueScore(student.grades[index]) !== null,
      ) ?? false)
    : false;

  return {
    ordinal,
    label: partialLabel(ordinal),
    partial,
    student,
    info,
    attendance,
    attendanceStudent,
    analytics,
    consistency,
    stats: collectPartialStats(partial, student),
    risk,
    riskBasis,
    right: attendanceStudent?.right ?? 'no_data',
    status: info?.status ?? 'unknown',
    expectedTotal,
    hasGrades: partial !== null && student !== null,
    hasAttendance: attendance !== null && attendanceStudent !== null,
    studentInGrades: student !== null,
    studentInAttendance: attendanceStudent !== null,
    hasAppliedEvaluations:
      partial?.evaluations.some((evaluation) => evaluation.applied) ?? false,
    hasStudentScores,
  };
}

function npCell(view: StudentPartialView): ComparisonCell {
  if (!view.partial) {
    return {
      text: '—',
      hint: view.attendance ? 'Solo asistencia' : 'Sin importar',
      tone: 'muted',
    };
  }
  if (!view.student) {
    return { text: '—', hint: 'Sin registro', tone: 'muted' };
  }
  if (!view.hasStudentScores) {
    return {
      text: '—',
      hint: view.hasAppliedEvaluations
        ? 'Sin notas registradas'
        : 'Sin evaluaciones aplicadas',
      tone: 'muted',
    };
  }
  return {
    text: `${fmtScore(view.student.np)} / ${fmtScore(view.expectedTotal)}`,
    hint: view.student.status === 'InProgress' ? 'provisional' : undefined,
  };
}

function recordedCell(view: StudentPartialView): ComparisonCell {
  if (!view.partial) {
    return {
      text: '—',
      hint: view.attendance ? 'Solo asistencia' : 'Sin importar',
      tone: 'muted',
    };
  }
  if (!view.student) {
    return { text: '—', hint: 'Sin registro', tone: 'muted' };
  }
  if (view.stats.applied === 0) {
    return { text: '—', hint: 'Sin evaluaciones aplicadas', tone: 'muted' };
  }
  return {
    text: `${view.stats.recorded} de ${view.stats.applied}`,
    hint: view.stats.recorded === 0 ? 'Sin registros' : undefined,
    tone: view.stats.recorded === 0 ? 'warning' : undefined,
  };
}

function pendingCell(view: StudentPartialView): ComparisonCell {
  if (!view.partial) {
    return {
      text: '—',
      hint: view.attendance ? 'Solo asistencia' : 'Sin importar',
      tone: 'muted',
    };
  }
  if (!view.student) {
    return { text: '—', hint: 'Sin registro', tone: 'muted' };
  }
  return {
    text: String(view.stats.pending),
    tone: view.stats.pending > 0 ? 'warning' : undefined,
  };
}

function riskCell(view: StudentPartialView): ComparisonCell {
  const tone =
    view.risk === 'on_track'
      ? 'positive'
      : view.risk === 'attention'
        ? 'warning'
        : view.risk === 'at_risk' || view.risk === 'high_risk'
          ? 'negative'
          : 'muted';
  const hint =
    view.ordinal === 2 && view.risk !== 'no_data'
      ? view.riskBasis === 'final'
        ? 'acumulado'
        : 'provisional'
      : undefined;
  return { text: academicRiskLabel(view.risk), hint, tone };
}

function attendanceCell(view: StudentPartialView): ComparisonCell {
  if (!view.attendance) {
    return { text: '—', hint: 'Sin planilla', tone: 'muted' };
  }
  if (!view.attendanceStudent) {
    return { text: '—', hint: 'Sin registro', tone: 'muted' };
  }
  return {
    text: fmtPercent(view.attendanceStudent.pct, 1),
    tone: view.right === 'lost' ? 'negative' : undefined,
  };
}

function rightCell(view: StudentPartialView): ComparisonCell {
  if (!view.attendance) {
    return { text: '—', hint: 'Sin planilla', tone: 'muted' };
  }
  if (!view.attendanceStudent) {
    return { text: '—', hint: 'Sin registro', tone: 'muted' };
  }
  return {
    text: attendanceRightShortLabel(view.right),
    tone:
      view.right === 'preserved'
        ? 'positive'
        : view.right === 'lost'
          ? 'negative'
          : 'muted',
  };
}

function npChange(
  first: StudentPartialView,
  second: StudentPartialView,
): ComparisonCell | null {
  if (
    !first.student ||
    !second.student ||
    !first.hasStudentScores ||
    !second.hasStudentScores
  ) {
    return null;
  }
  const delta = second.student.np - first.student.np;
  return {
    text: formatDelta(delta),
    tone: delta > 0 ? 'positive' : delta < 0 ? 'negative' : undefined,
    hint:
      first.student.status === 'InProgress' ||
      second.student.status === 'InProgress'
        ? 'provisional'
        : undefined,
  };
}

function pendingChange(
  first: StudentPartialView,
  second: StudentPartialView,
): ComparisonCell | null {
  if (!first.partial || !second.partial || !first.student || !second.student) {
    return null;
  }
  const delta = second.stats.pending - first.stats.pending;
  if (delta === 0) return { text: 'Sin cambio' };
  return {
    text: `${delta > 0 ? '+' : ''}${delta}`,
    tone: delta > 0 ? 'warning' : 'positive',
  };
}

function attendanceChange(
  first: StudentPartialView,
  second: StudentPartialView,
): ComparisonCell | null {
  const firstPct = first.attendanceStudent?.pct;
  const secondPct = second.attendanceStudent?.pct;
  if (
    firstPct === null ||
    firstPct === undefined ||
    secondPct === null ||
    secondPct === undefined
  ) {
    return null;
  }
  const delta = secondPct - firstPct;
  return {
    text:
      delta === 0
        ? 'Sin cambio'
        : `${delta > 0 ? '+' : ''}${fmtNumber(delta, 1)} pp`,
    tone: delta > 0 ? 'positive' : delta < 0 ? 'negative' : undefined,
  };
}

export function buildPartialComparison(
  views: Record<PartialOrdinal, StudentPartialView>,
): StudentComparison {
  const first = views[1];
  const second = views[2];

  return {
    hasAnyData:
      first.partial !== null ||
      first.attendance !== null ||
      second.partial !== null ||
      second.attendance !== null,
    rows: [
      {
        id: 'np',
        label: 'Nota del parcial',
        first: npCell(first),
        second: npCell(second),
        change: npChange(first, second),
      },
      {
        id: 'recorded',
        label: 'Entregas registradas',
        first: recordedCell(first),
        second: recordedCell(second),
        change: null,
      },
      {
        id: 'pending',
        label: 'Entregas pendientes',
        first: pendingCell(first),
        second: pendingCell(second),
        change: pendingChange(first, second),
      },
      {
        id: 'risk',
        label: 'Riesgo académico',
        first: riskCell(first),
        second: riskCell(second),
        change: null,
      },
      {
        id: 'attendance',
        label: 'Asistencia',
        first: attendanceCell(first),
        second: attendanceCell(second),
        change: attendanceChange(first, second),
      },
      {
        id: 'right',
        label: 'Derecho a examen',
        first: rightCell(first),
        second: rightCell(second),
        change: null,
      },
    ],
  };
}
