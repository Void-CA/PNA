import { useMemo } from 'react';

import { partialLabel } from '@/features/classes/lib/format';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialSelection } from '../../contracts/selection';
import {
  buildStudentRows,
  countStudentRisks,
  selectStudentRows,
  type StudentRiskBasis,
  type StudentTableAvailability,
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

  const finalKnown = course.students.some(
    (student) => student.final_grade !== null,
  );
  const allFinalKnown = course.students.every(
    (student) => student.final_grade !== null,
  );
  const riskBasis: StudentRiskBasis =
    partial === 1
      ? 'partial'
      : partial === 2
        ? finalKnown
          ? allFinalKnown
            ? 'final'
            : 'mixed'
          : 'partial'
        : finalKnown
          ? 'final'
          : 'none';
  const riskLabel =
    partial === 1
      ? 'Riesgo · primer parcial'
      : partial === 2
        ? riskBasis === 'partial'
          ? 'Riesgo · segundo parcial'
          : riskBasis === 'mixed'
            ? 'Riesgo final o del parcial'
            : 'Riesgo acumulado'
        : 'Riesgo final';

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
    final: rows.some((row) => row.final_grade !== null),
    risk: rows.some((row) => row.academicRisk !== 'no_data'),
    attendance: rows.some((row) => row.attendanceSort !== null),
    riskBasis,
    riskLabel,
    attendanceLabel,
    missingPartial,
  };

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
    availability,
  };
}
