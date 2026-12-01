import { useMemo } from 'react';

import { partialLabel } from '@/features/classes/lib/format';
import type { ClassProjection } from '@/features/classes/contracts/analytics';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialSelection } from '../../contracts/selection';
import {
  buildStudentRows,
  countStudentProjections,
  countStudentRisks,
  selectStudentRows,
  type StudentRiskBasis,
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
    partial === 1
      ? 'risk'
      : course.class.finals_are_definitive
        ? 'final'
        : projection !== null
          ? 'projection'
          : 'risk';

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
        riskFilter: filters.riskFilter,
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
      filters.riskFilter,
      filters.projectionFilter,
      statusMode,
      filters.attendanceFilter,
      filters.rangeKey,
      filters.range,
      filters.deltaFilter,
      filters.sort,
    ],
  );

  const risks = useMemo(() => countStudentRisks(rows), [rows]);
  const projectionCounts = useMemo(() => countStudentProjections(rows), [rows]);

  const showNeeded =
    statusMode === 'projection' ||
    (partial === 1 &&
      course.students.some(
        (student) => student.np1 !== null && student.np2 === null,
      ));

  const finalKnown = course.students.some(
    (student) => student.final_grade !== null,
  );
  const allFinalKnown = course.students.every(
    (student) => student.final_grade !== null,
  );
  const riskBasis: StudentRiskBasis =
    statusMode === 'risk'
      ? 'partial'
      : statusMode === 'final'
        ? 'final'
        : finalKnown
          ? allFinalKnown
            ? 'final'
            : 'mixed'
          : 'partial';

  const riskLabel =
    statusMode === 'projection'
      ? 'Proyección'
      : statusMode === 'final'
        ? 'Resultado final'
        : 'Riesgo · primer parcial';

  const statusSummary =
    statusMode === 'projection'
      ? `${projectionCounts.assured} asegurados, ${projectionCounts.feasible} asequibles, ${projectionCounts.conditional} condicionales, ${projectionCounts.risky} riesgosos, ${projectionCounts.impossible} imposibles${
          projectionCounts.unknown > 0
            ? ` · ${projectionCounts.unknown} sin datos`
            : ''
        }`
      : statusMode === 'final'
        ? `${rows.filter((row) => row.final_grade !== null && row.final_grade >= 70).length} aprobados, ${rows.filter((row) => row.final_grade !== null && row.final_grade < 70).length} reprobados`
        : undefined;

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
    risk: statusMode === 'risk' && rows.some((row) => row.academicRisk !== 'no_data'),
    projection: statusMode === 'projection',
    statusMode,
    attendance: rows.some((row) => row.attendanceSort !== null),
    riskBasis,
    riskLabel,
    attendanceLabel,
    missingPartial,
  };

  const rangeBase = statusMode === 'final' ? 'Nota final' : 'Avance';
  const rangeChipLabel =
    filters.rangeKey === 'none'
      ? statusMode === 'final'
        ? 'Sin nota final'
        : 'Sin avance'
      : filters.rangeKey === 'pass'
        ? `${rangeBase} ≥70`
        : filters.rangeKey === 'fail'
          ? `${rangeBase} <70`
          : `${rangeBase} ${filters.range?.label ?? ''}`;

  return {
    rows,
    filtered,
    risks,
    projectionCounts,
    statusLabel: riskLabel,
    statusSummary,
    showNeeded,
    rangeChipLabel,
    availability,
  };
}
