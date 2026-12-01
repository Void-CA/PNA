import { useDensity } from '@/shared/context/DensityContext';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialSelection } from '../../contracts/selection';
import type { SortKey } from './studentRows';
import { StudentsDataNotice } from './StudentsDataNotice';
import { StudentsSummary } from './StudentsSummary';
import { StudentsTable } from './StudentsTable';
import { StudentsToolbar } from './StudentsToolbar';
import { useStudentsPanelData } from './useStudentsPanelData';
import { useStudentsPanelFilters } from './useStudentsPanelFilters';

interface StudentsPanelProps {
  course: CourseAnalysis;
  partial: PartialSelection;
  onSelect: (carnet: string) => void;
}

export function StudentsPanel({ course, partial, onSelect }: StudentsPanelProps) {
  const { density } = useDensity();
  const compact = density === 'compact';
  const defaultSortKey: SortKey = course.students.some(
    (student) => student.final_grade !== null,
  )
    ? 'final'
    : partial === 2 && course.partial2
      ? 'np2'
      : partial === 1 && course.partial1
        ? 'np1'
        : 'name';
  const filters = useStudentsPanelFilters(defaultSortKey);
  const { filtered, showNeeded, risks, rangeChipLabel, availability } =
    useStudentsPanelData(course, partial, filters);
  const hasAttendance1 = (course.attendance1?.students ?? []).some(
    (student) => student.pct !== null,
  );
  const hasAttendance2 = (course.attendance2?.students ?? []).some(
    (student) => student.pct !== null,
  );
  const attendanceMissing =
    partial === 'final'
      ? !hasAttendance1 && !hasAttendance2
      : partial === 1
        ? !hasAttendance1
        : !hasAttendance2;

  return (
    <div className="space-y-5">
      <StudentsToolbar
        search={filters.search}
        onSearchChange={filters.setSearch}
        riskFilter={filters.riskFilter}
        attendanceFilter={filters.attendanceFilter}
        onRiskChange={(value) => filters.updateParams({ risk: value })}
        onAttendanceChange={(value) =>
          filters.updateParams({ attendance: value })
        }
        hasFilters={filters.hasFilters}
        onReset={filters.resetFilters}
      />
      <StudentsDataNotice
        partial={partial}
        missingPartial={availability.missingPartial}
        attendanceMissing={attendanceMissing}
      />
      <StudentsSummary
        filteredCount={filtered.length}
        totalCount={course.class.student_count}
        risks={risks}
        riskLabel={availability.riskLabel}
        rangeKey={filters.rangeKey}
        rangeChipLabel={rangeChipLabel}
        deltaFilter={filters.deltaFilter}
        onClearRange={() => filters.updateParams({ range: null })}
        onClearDelta={() => filters.updateParams({ delta: null })}
      />
      <StudentsTable
        students={filtered}
        compact={compact}
        showNeeded={showNeeded}
        partial={partial}
        availability={availability}
        sort={filters.sort}
        onSort={filters.handleSort}
        onSelect={onSelect}
      />
    </div>
  );
}
