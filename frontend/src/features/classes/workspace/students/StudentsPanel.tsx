import { useDensity } from '@/shared/context/DensityContext';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialSelection } from '../../contracts/selection';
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
  const filters = useStudentsPanelFilters();
  const { filtered, showNeeded, risks, rangeChipLabel } = useStudentsPanelData(
    course,
    partial,
    filters,
  );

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
      <StudentsSummary
        filteredCount={filtered.length}
        totalCount={course.class.student_count}
        risks={risks}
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
        sort={filters.sort}
        onSort={filters.handleSort}
        onSelect={onSelect}
      />
    </div>
  );
}
