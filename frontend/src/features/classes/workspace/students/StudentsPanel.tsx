import { useDensity } from '@/shared/context/DensityContext';
import type { ClassProjection } from '@/features/classes/contracts/analytics';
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
  projection: ClassProjection | null;
  onSelect: (carnet: string) => void;
}

export function StudentsPanel({
  course,
  partial,
  projection,
  onSelect,
}: StudentsPanelProps) {
  const { density } = useDensity();
  const compact = density === 'compact';
  const defaultSortKey: SortKey = course.class.finals_are_definitive
    ? 'final'
    : (partial === 2 || partial === 'final') && course.partial2
      ? 'np2'
      : partial === 1 && course.partial1
        ? 'np1'
        : 'name';
  const filters = useStudentsPanelFilters(defaultSortKey);
  const {
    filtered,
    showNeeded,
    risks,
    statusLabel,
    statusSummary,
    rangeChipLabel,
    availability,
  } = useStudentsPanelData(course, partial, projection, filters);

  return (
    <div className="space-y-5">
      <StudentsToolbar
        search={filters.search}
        onSearchChange={filters.setSearch}
        statusMode={availability.statusMode}
        riskFilter={filters.riskFilter}
        projectionFilter={filters.projectionFilter}
        attendanceFilter={filters.attendanceFilter}
        onRiskChange={(value) => filters.updateParams({ risk: value })}
        onProjectionChange={(value) =>
          filters.updateParams({ projection: value })
        }
        onAttendanceChange={(value) =>
          filters.updateParams({ attendance: value })
        }
        hasFilters={filters.hasFilters}
        onReset={filters.resetFilters}
      />
      <StudentsDataNotice
        partial={partial}
        missingPartial={availability.missingPartial}
      />
      <StudentsSummary
        filteredCount={filtered.length}
        totalCount={course.class.student_count}
        risks={risks}
        riskLabel={availability.riskLabel}
        statusLabel={statusLabel}
        statusSummary={statusSummary}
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
