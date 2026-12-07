import { fmtPercent } from '@/shared/lib/format';
import { partialShortLabel } from '@/features/classes/lib/format';
import type { AttendanceRight } from '@/features/classes/lib/risk';
import type {
  CourseAnalysis,
  CourseStudentSummary,
} from '@/features/classes/contracts/course';
import type { AttendanceAnalysis } from '@/features/classes/contracts/attendance';
import type {
  PartialAnalysis,
} from '@/features/classes/contracts/gradebook';
import type {
  ClassProjection,
  ProjectionStatus,
} from '@/features/classes/contracts/analytics';
import {
  PROJECTION_ORDER,
  projectionLabel,
} from '@/features/classes/lib/projection';
import {
  PERFORMANCE_LEVEL_ORDER,
  type PartialPerformanceLevel,
} from '@/features/classes/lib/performanceLevel';
import type { PartialSelection } from '../../contracts/selection';

export type SortKey =
  | 'name'
  | 'top'
  | 'np1'
  | 'np2'
  | 'lost'
  | 'level'
  | 'final'
  | 'projection'
  | 'attendance';
export type ProjectionFilter = ProjectionStatus | 'risk' | 'all';
export type AttendanceFilter = AttendanceRight | 'all';
export type DeltaFilter = 'up' | 'same' | 'down';
export type StudentStatusMode = 'none' | 'projection' | 'final';

export interface StudentSort {
  key: SortKey;
  direction: 'asc' | 'desc';
}

/** Estado de `aria-sort` para la columna indicada. */
export function ariaSortFor(
  sort: StudentSort,
  key: SortKey,
): 'ascending' | 'descending' | 'none' {
  if (sort.key !== key) return 'none';
  return sort.direction === 'asc' ? 'ascending' : 'descending';
}

export interface StudentRow extends CourseStudentSummary {
  /** Posición por nota en el parcial o la vista final seleccionada. */
  top: number | null;
  /** Puntos perdidos en las evaluaciones aplicadas del parcial seleccionado. */
  lostPoints: number | null;
  /** Puntos disponibles en las evaluaciones aplicadas del parcial seleccionado. */
  availablePoints: number | null;
  /** Nivel de rendimiento del parcial seleccionado. */
  performanceLevel: PartialPerformanceLevel | null;
  projectionStatus: ProjectionStatus | null;
  projectionLabel: string | null;
  needRemaining: number | null;
  remainingMax: number | null;
  requiredRate: number | null;
  selectedPct: number | null;
  rangeValue: number | null;
  attendanceRight: AttendanceRight;
  attendanceLabel: string;
  attendanceSort: number | null;
}

export interface RangeGroup {
  label: string;
  min: number;
  max: number;
}

export interface StudentTableAvailability {
  np1: boolean;
  np2: boolean;
  final: boolean;
  top: boolean;
  lostPoints: boolean;
  performance: boolean;
  projection: boolean;
  statusMode: StudentStatusMode;
  attendance: boolean;
  attendanceLabel: string;
  missingPartial: 1 | 2 | null;
}

/**
 * Columnas de nota visibles: el parcial activo muestra solo su nota. La vista
 * final conserva ambos parciales como contexto del promedio.
 */
export function resolveNpColumns(
  partial: PartialSelection,
  compact: boolean,
  availability: Pick<StudentTableAvailability, 'np1' | 'np2'>,
): { np1: boolean; np2: boolean } {
  return {
    np1: !compact && availability.np1 && partial !== 2,
    np2: !compact && availability.np2 && partial !== 1,
  };
}

export function topColumnLabel(partial: PartialSelection): string {
  if (partial === 'final') return 'Top final';
  return partial === 1 ? 'Top P1' : 'Top P2';
}

/**
 * Columnas de cierre del curso. «Necesita» y «Proyección» solo se muestran en
 * la vista final: en un parcial se ve la nota real de ese parcial.
 */
export function resolveOutcomeColumns(
  partial: PartialSelection,
  statusMode: StudentStatusMode,
): { needed: boolean; projection: boolean } {
  const visible = partial === 'final' && statusMode === 'projection';
  return { needed: visible, projection: visible };
}

/**
 * Evita ordenar por una columna que no está visible al cambiar de parcial.
 * Si la nota final no es definitiva, `final` tampoco es una columna válida.
 */
export function normalizeStudentSort(
  sort: StudentSort,
  partial: PartialSelection,
  fallbackKey: SortKey = 'name',
): StudentSort {
  if (partial === 1 && sort.key === 'np2') {
    return { ...sort, key: 'np1' };
  }
  if (partial === 2 && sort.key === 'np1') {
    return { ...sort, key: 'np2' };
  }
  if (partial !== 'final' && sort.key === 'final' && fallbackKey !== 'final') {
    return { ...sort, key: fallbackKey };
  }
  if (
    partial === 'final' &&
    (sort.key === 'lost' || sort.key === 'level')
  ) {
    return { ...sort, key: fallbackKey };
  }
  return sort;
}

export const SORT_KEYS: SortKey[] = [
  'name',
  'top',
  'np1',
  'np2',
  'lost',
  'level',
  'final',
  'projection',
  'attendance',
];
export const PROJECTION_FILTERS: ProjectionFilter[] = [
  'all',
  'risk',
  'assured',
  'feasible',
  'conditional',
  'risky',
  'impossible',
  'unknown',
];
export const ATTENDANCE_FILTERS: AttendanceFilter[] = [
  'all',
  'preserved',
  'lost',
  'no_data',
];
export const DELTA_FILTERS: DeltaFilter[] = ['up', 'same', 'down'];

export const DELTA_LABELS: Record<DeltaFilter, string> = {
  up: 'Mejoraron entre parciales',
  same: 'Se mantuvieron entre parciales',
  down: 'Bajaron entre parciales',
};

export const RANGE_GROUPS: Record<string, RangeGroup | null> = {
  '0-50': { label: '0–50', min: 0, max: 50 },
  '50-60': { label: '50–60', min: 50, max: 60 },
  '60-70': { label: '60–70', min: 60, max: 70 },
  '70-80': { label: '70–80', min: 70, max: 80 },
  '80-90': { label: '80–90', min: 80, max: 90 },
  '90-100': { label: '90–100', min: 90, max: 100.0001 },
  pass: { label: '≥70', min: 70, max: 100.0001 },
  fail: { label: '<70', min: 0, max: 70 },
  none: null,
};

export function isOneOf<T extends string>(
  options: readonly T[],
  value: string | null,
): value is T {
  return value !== null && (options as readonly string[]).includes(value);
}

export function buildStudentRows(
  course: CourseAnalysis,
  partial: PartialSelection,
  partialAnalysis: PartialAnalysis | null,
  attendanceAnalysis: AttendanceAnalysis | null,
  projection: ClassProjection | null = null,
): StudentRow[] {
  const projectionByCarnet = new Map(
    (projection?.students ?? []).map((student) => [student.carnet, student]),
  );
  const statusMode: StudentStatusMode =
    partial === 'final'
      ? course.class.finals_are_definitive
        ? 'final'
        : projection !== null
          ? 'projection'
          : 'none'
      : projection !== null && projection.phase !== 'definitive'
        ? 'projection'
        : 'none';
  const p1Pct = new Map(
    (course.attendance1?.students ?? []).map((student) => [
      student.carnet,
      student.pct,
    ]),
  );
  const p2Pct = new Map(
    (course.attendance2?.students ?? []).map((student) => [
      student.carnet,
      student.pct,
    ]),
  );
  const partialStudents = new Map(
    (partialAnalysis?.students ?? []).map((student) => [student.carnet, student]),
  );
  const p1Students = new Map(
    (course.partial1?.students ?? []).map((student) => [student.carnet, student]),
  );
  const p2Students = new Map(
    (course.partial2?.students ?? []).map((student) => [student.carnet, student]),
  );
  const selectedAttendance = new Map(
    (attendanceAnalysis?.students ?? []).map((student) => [
      student.carnet,
      student.pct,
    ]),
  );
  const selectedRight = new Map(
    (attendanceAnalysis?.students ?? []).map((student) => [
      student.carnet,
      student.right,
    ]),
  );

  return course.students.map((student) => {
    const partialStudent = partialStudents.get(student.carnet) ?? null;
    const p1Student = p1Students.get(student.carnet) ?? null;
    const p2Student = p2Students.get(student.carnet) ?? null;
    // Un estudiante sin notas aplicadas sigue "En curso": su NP no es 0.
    const np1 = p1Student && !p1Student.in_progress ? student.np1 : null;
    const np2 = p2Student && !p2Student.in_progress ? student.np2 : null;
    const finalGrade =
      np1 !== null && np2 !== null ? student.final_grade : null;
    const studentProjection = projectionByCarnet.get(student.carnet) ?? null;
    const projectionStatus =
      statusMode === 'projection'
        ? (studentProjection?.status ?? 'unknown')
        : null;
    const projectionLabelValue = projectionStatus
      ? projectionLabel(projectionStatus)
      : null;
    const fallbackNeed =
      partial === 1 && np1 !== null && np2 === null
        ? student.points_needed_in_p2
        : null;
    const needRemaining =
      statusMode === 'projection'
        ? (studentProjection?.need_remaining ?? null)
        : fallbackNeed;
    const remainingMax =
      statusMode === 'projection'
        ? (studentProjection?.remaining_max ?? null)
        : fallbackNeed === null
          ? null
          : 100;
    const requiredRate =
      statusMode === 'projection'
        ? (studentProjection?.required_rate_low ?? null)
        : needRemaining !== null &&
            remainingMax !== null &&
            remainingMax > 0
          ? needRemaining / remainingMax
          : null;
    const rangeValue =
      partial === 'final'
        ? finalGrade
        : partialStudent && !partialStudent.in_progress
          ? partialStudent.np
          : null;
    const top =
      partial === 'final'
        ? course.class.finals_are_definitive
          ? student.final_top
          : null
        : partial === 1
          ? (p1Student?.top ?? null)
          : (p2Student?.top ?? null);
    const lostPoints =
      partial === 'final'
        ? null
        : partialStudent && !partialStudent.in_progress
          ? partialStudent.lost_points
          : null;
    const availablePoints =
      partial === 'final'
        ? null
        : partial === 1
          ? (course.partial1?.class.evaluated_total ?? null)
          : (course.partial2?.class.evaluated_total ?? null);
    const performanceLevel =
      partial === 'final'
        ? null
        : partialStudent && !partialStudent.in_progress
          ? partialStudent.level
          : 'no_data';

    const first = p1Pct.get(student.carnet) ?? null;
    const second = p2Pct.get(student.carnet) ?? null;
    const selectedPct =
      partial === 'final' ? null : (selectedAttendance.get(student.carnet) ?? null);
    const attendanceRight =
      partial === 'final'
        ? student.attendance_right
        : (selectedRight.get(student.carnet) ?? 'no_data');
    const attendanceLabel =
      partial === 'final'
        ? [
            first !== null ? `${partialShortLabel(1)} ${fmtPercent(first, 0)}` : null,
            second !== null ? `${partialShortLabel(2)} ${fmtPercent(second, 0)}` : null,
          ]
            .filter(Boolean)
            .join(' · ') || 'Sin datos'
        : fmtPercent(selectedPct, 1);

    const known = [first, second].filter(
      (value): value is number => value !== null,
    );
    const attendanceSort =
      partial === 'final'
        ? known.length > 0
          ? Math.min(...known)
          : null
        : selectedPct;

    return {
      ...student,
      np1,
      np2,
      final_grade: finalGrade,
      final_is_definitive: finalGrade !== null && student.final_is_definitive,
      passed: finalGrade !== null ? student.passed : null,
      points_needed_in_p2: np1 !== null ? student.points_needed_in_p2 : null,
      mathematically_possible: np1 !== null ? student.mathematically_possible : null,
      projectionStatus,
      projectionLabel: projectionLabelValue,
      needRemaining,
      remainingMax,
      requiredRate,
      selectedPct,
      rangeValue,
      top,
      lostPoints,
      availablePoints,
      performanceLevel,
      attendanceRight,
      attendanceLabel,
      attendanceSort,
    };
  });
}

export function selectStudentRows(
  rows: StudentRow[],
  {
    search,
    projectionFilter,
    statusMode,
    attendanceFilter,
    rangeKey,
    range,
    deltaFilter,
    sort,
  }: {
    search: string;
    projectionFilter: ProjectionFilter;
    statusMode: StudentStatusMode;
    attendanceFilter: AttendanceFilter;
    rangeKey: string | null;
    range: RangeGroup | null;
    deltaFilter: DeltaFilter | null;
    sort: StudentSort;
  },
): StudentRow[] {
  const term = search.trim().toLowerCase();
  const result = rows.filter((student) => {
    const matchesSearch =
      !term ||
      student.name.toLowerCase().includes(term) ||
      student.carnet.toLowerCase().includes(term);
    const matchesProjection =
      statusMode !== 'projection' ||
      projectionFilter === 'all' ||
      (projectionFilter === 'risk'
        ? student.projectionStatus === 'risky' ||
          student.projectionStatus === 'conditional' ||
          student.projectionStatus === 'impossible'
        : student.projectionStatus === projectionFilter);
    const matchesAttendance =
      attendanceFilter === 'all' ||
      student.attendanceRight === attendanceFilter;

    const rangeValue =
      statusMode === 'final' ? student.final_grade : student.rangeValue;
    let matchesRange = true;
    if (rangeKey === 'none') {
      matchesRange = rangeValue === null;
    } else if (range) {
      matchesRange =
        rangeValue !== null &&
        rangeValue >= range.min &&
        rangeValue < range.max;
    }

    let matchesDelta = true;
    if (deltaFilter) {
      const delta =
        student.np1 !== null && student.np2 !== null
          ? student.np2 - student.np1
          : null;
      matchesDelta =
        delta !== null &&
        (deltaFilter === 'up'
          ? delta > 0
          : deltaFilter === 'same'
            ? delta === 0
            : delta < 0);
    }

    return (
      matchesSearch &&
      matchesProjection &&
      matchesAttendance &&
      matchesRange &&
      matchesDelta
    );
  });

  return [...result].sort((a, b) => {
    const direction = sort.direction === 'asc' ? 1 : -1;
    switch (sort.key) {
      case 'name':
        return a.name.localeCompare(b.name) * direction;
      case 'top': {
        if (a.top === null && b.top === null) return 0;
        if (a.top === null) return 1;
        if (b.top === null) return -1;
        return (a.top - b.top) * direction;
      }
      case 'np1':
        return ((a.np1 ?? -1) - (b.np1 ?? -1)) * direction;
      case 'np2':
        return ((a.np2 ?? -1) - (b.np2 ?? -1)) * direction;
      case 'lost': {
        if (a.lostPoints === null && b.lostPoints === null) return 0;
        if (a.lostPoints === null) return 1;
        if (b.lostPoints === null) return -1;
        return (a.lostPoints - b.lostPoints) * direction;
      }
      case 'level': {
        if (a.performanceLevel === null && b.performanceLevel === null) return 0;
        if (a.performanceLevel === null) return 1;
        if (b.performanceLevel === null) return -1;
        return (
          (PERFORMANCE_LEVEL_ORDER[a.performanceLevel] -
            PERFORMANCE_LEVEL_ORDER[b.performanceLevel]) *
          direction
        );
      }
      case 'projection':
        return (
          (a.projectionStatus ? PROJECTION_ORDER[a.projectionStatus] : 9) -
          (b.projectionStatus ? PROJECTION_ORDER[b.projectionStatus] : 9)
        ) * direction;
      case 'attendance':
        return ((a.attendanceSort ?? -1) - (b.attendanceSort ?? -1)) * direction;
      case 'final':
      default:
        return ((a.final_grade ?? -1) - (b.final_grade ?? -1)) * direction;
    }
  });
}

export function countStudentProjections(
  rows: StudentRow[],
): Record<ProjectionStatus, number> {
  const counts: Record<ProjectionStatus, number> = {
    definitive: 0,
    assured: 0,
    feasible: 0,
    conditional: 0,
    risky: 0,
    impossible: 0,
    unknown: 0,
  };
  for (const row of rows) {
    if (row.projectionStatus) counts[row.projectionStatus] += 1;
  }
  return counts;
}
