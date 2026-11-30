import { useMemo } from 'react';

import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialSelection } from '../../contracts/selection';
import {
  buildStudentRows,
  countStudentRisks,
  selectStudentRows,
} from './studentRows';
import type { StudentsPanelFilters } from './useStudentsPanelFilters';

export function useStudentsPanelData(
  course: CourseAnalysis,
  partial: PartialSelection,
  filters: StudentsPanelFilters,
) {
  const partialAnalysis =
    partial === 1 ? course.partial1 : partial === 2 ? course.partial2 : null;
  const attendanceAnalysis =
    partial === 1 ? course.attendance1 : partial === 2 ? course.attendance2 : null;

  const rows = useMemo(
    () => buildStudentRows(course, partial, partialAnalysis, attendanceAnalysis),
    [course, partial, partialAnalysis, attendanceAnalysis],
  );

  const filtered = useMemo(
    () =>
      selectStudentRows(rows, {
        search: filters.search,
        riskFilter: filters.riskFilter,
        attendanceFilter: filters.attendanceFilter,
        rangeKey: filters.rangeKey,
        range: filters.range,
        deltaFilter: filters.deltaFilter,
        sort: filters.sort,
        partial,
      }),
    [
      rows,
      filters.search,
      filters.riskFilter,
      filters.attendanceFilter,
      filters.rangeKey,
      filters.range,
      filters.deltaFilter,
      filters.sort,
      partial,
    ],
  );

  const risks = useMemo(() => countStudentRisks(rows), [rows]);

  const showNeeded =
    partial === 1 &&
    course.students.some((student) => student.np1 !== null && student.np2 === null);

  const rangeChipLabel =
    filters.rangeKey === 'none'
      ? 'Sin nota final'
      : filters.rangeKey === 'pass'
        ? 'Nota final ≥70'
        : filters.rangeKey === 'fail'
          ? 'Nota final <70'
          : `${partial === 'final' ? 'Nota final' : 'Avance'} ${filters.range?.label ?? ''}`;

  return {
    rows,
    filtered,
    risks,
    showNeeded,
    rangeChipLabel,
  };
}
