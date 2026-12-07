import { useMemo } from 'react';

import { partialLabel } from '@/features/classes/lib/format';
import { commonRemainingMax } from '@/features/classes/lib/projection';
import type { ClassProjection } from '@/features/classes/contracts/analytics';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialSelection } from '../../contracts/selection';
import {
  buildStudentRows,
  resolveOutcomeColumns,
  selectStudentRows,
  type StudentStatusMode,
  type StudentTableAvailability,
} from './studentRows';
import type { StudentsPanelFilters } from './useStudentsPanelFilters';

export function useStudentsPanelData(
  course: CourseAnalysis,
  partial: PartialSelection,
  projection: ClassProjection | null,
  filters: StudentsPanelFilters,
) {
  const partialAnalysis =
    partial === 1 ? course.partial1 : partial === 2 ? course.partial2 : null;
  const attendanceAnalysis =
    partial === 1 ? course.attendance1 : partial === 2 ? course.attendance2 : null;

  const statusMode: StudentStatusMode =
    partial === 'final'
      ? course.class.finals_are_definitive
        ? 'final'
        : projection !== null
          ? 'projection'
          : 'none'
      : 'none';

  const rows = useMemo(
    () =>
      buildStudentRows(
        course,
        partial,
        partialAnalysis,
        attendanceAnalysis,
        projection,
      ),
    [
      course,
      partial,
      partialAnalysis,
      attendanceAnalysis,
      projection,
    ],
  );

  const filtered = useMemo(
    () =>
      selectStudentRows(rows, {
        search: filters.search,
        projectionFilter: filters.projectionFilter,
        statusMode,
        attendanceFilter: filters.attendanceFilter,
        rangeKey: filters.rangeKey,
        range: filters.range,
        deltaFilter: filters.deltaFilter,
        sort: filters.sort,
      }),
    [
      rows,
      filters.search,
      filters.projectionFilter,
      statusMode,
      filters.attendanceFilter,
      filters.rangeKey,
      filters.range,
      filters.deltaFilter,
      filters.sort,
    ],
  );

  const outcomeColumns = resolveOutcomeColumns(partial, statusMode);
  const showNeeded = outcomeColumns.needed;

  const remainingPoints = showNeeded
    ? commonRemainingMax(rows.map((row) => row.remainingMax))
    : null;

  const missingPartial: 1 | 2 | null = !course.partial1
    ? 1
    : partial === 'final' && !course.partial2
      ? 2
      : null;

  const hasAttendance1 = (course.attendance1?.students ?? []).some(
    (student) => student.pct !== null,
  );
  const hasAttendance2 = (course.attendance2?.students ?? []).some(
    (student) => student.pct !== null,
  );
  const attendanceLabel =
    partial === 'final'
      ? hasAttendance1 && hasAttendance2
        ? 'Asistencia · primer y segundo parcial'
        : hasAttendance1
          ? 'Asistencia · primer parcial'
          : 'Asistencia · segundo parcial'
      : `Asistencia · ${partialLabel(partial).toLowerCase()}`;

  const availability: StudentTableAvailability = {
    np1: rows.some((row) => row.np1 !== null),
    np2: rows.some((row) => row.np2 !== null),
    final:
      course.class.finals_are_definitive &&
      rows.some((row) => row.final_grade !== null),
    top: rows.some((row) => row.top !== null),
    lostPoints:
      partial !== 'final' && rows.some((row) => row.lostPoints !== null),
    performance:
      partial !== 'final' && rows.some((row) => row.performanceLevel !== null),
    projection: outcomeColumns.projection,
    statusMode,
    attendance: rows.some((row) => row.attendanceSort !== null),
    attendanceLabel,
    missingPartial,
  };

  const rangeBase = statusMode === 'final' ? 'Nota final' : 'Nota del parcial';
  const rangeChipLabel =
    filters.rangeKey === 'none'
      ? statusMode === 'final'
        ? 'Sin nota final'
        : 'Sin nota del parcial'
      : filters.rangeKey === 'pass'
        ? `${rangeBase} ≥70`
        : filters.rangeKey === 'fail'
          ? `${rangeBase} <70`
          : `${rangeBase} ${filters.range?.label ?? ''}`;

  return {
    rows,
    filtered,
    showNeeded,
    remainingPoints,
    rangeChipLabel,
    availability,
  };
}
