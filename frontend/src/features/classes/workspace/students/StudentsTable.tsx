import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { partialLabel } from '@/features/classes/lib/format';
import type { PartialSelection } from '../../contracts/selection';
import {
  ariaSortFor,
  type SortKey,
  type StudentRow,
  type StudentSort,
  type StudentTableAvailability,
} from './studentRows';
import { StudentRowView } from './StudentRowView';
import { SortButton } from './StudentsUi';

export function StudentsTable({
  students,
  compact,
  showNeeded,
  commonRemaining,
  partial,
  availability,
  sort,
  onSort,
  onSelect,
}: {
  students: StudentRow[];
  compact: boolean;
  showNeeded: boolean;
  commonRemaining: number | null;
  partial: PartialSelection;
  availability: StudentTableAvailability;
  sort: StudentSort;
  onSort: (key: SortKey) => void;
  onSelect: (carnet: string) => void;
}) {
  const showNp1 = !compact && availability.np1;
  const showNp2 = !compact && availability.np2;
  const activeDirection = (key: SortKey) =>
    sort.key === key ? sort.direction : undefined;

  return (
    <>
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-32">Carnet</TableHead>
              <TableHead aria-sort={ariaSortFor(sort, 'name')}>
                <SortButton
                  label="Nombre"
                  direction={activeDirection('name')}
                  onClick={() => onSort('name')}
                />
              </TableHead>
              {showNp1 && (
                <TableHead
                  className="min-w-[104px] text-center"
                  aria-sort={ariaSortFor(sort, 'np1')}
                >
                  <SortButton
                    label={partialLabel(1)}
                    direction={activeDirection('np1')}
                    onClick={() => onSort('np1')}
                    center
                  />
                </TableHead>
              )}
              {showNp2 && (
                <TableHead
                  className="min-w-[104px] text-center"
                  aria-sort={ariaSortFor(sort, 'np2')}
                >
                  <SortButton
                    label={partialLabel(2)}
                    direction={activeDirection('np2')}
                    onClick={() => onSort('np2')}
                    center
                  />
                </TableHead>
              )}
              {availability.final && (
                <TableHead className="text-center" aria-sort={ariaSortFor(sort, 'final')}>
                  <SortButton
                    label="Final"
                    direction={activeDirection('final')}
                    onClick={() => onSort('final')}
                    center
                  />
                </TableHead>
              )}
              {showNeeded && (
                <TableHead className="min-w-[150px] text-center">
                  Necesita
                </TableHead>
              )}
              {availability.projection && (
                <TableHead
                  className="text-center"
                  aria-sort={ariaSortFor(sort, 'projection')}
                >
                  <SortButton
                    label="Proyección"
                    direction={activeDirection('projection')}
                    onClick={() => onSort('projection')}
                    center
                  />
                </TableHead>
              )}
              {availability.risk && (
                <TableHead className="text-center" aria-sort={ariaSortFor(sort, 'risk')}>
                  <SortButton
                    label={availability.riskLabel}
                    direction={activeDirection('risk')}
                    onClick={() => onSort('risk')}
                    center
                  />
                </TableHead>
              )}
              {availability.attendance && (
                <TableHead
                  className="min-w-[132px] text-center"
                  aria-sort={ariaSortFor(sort, 'attendance')}
                >
                  <SortButton
                    label={availability.attendanceLabel}
                    direction={activeDirection('attendance')}
                    onClick={() => onSort('attendance')}
                    center
                  />
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.map((student) => (
              <StudentRowView
                key={student.carnet}
                student={student}
                showNp1={showNp1}
                showNp2={showNp2}
                showFinal={availability.final}
                showNeeded={showNeeded}
                showRemainingDenominator={commonRemaining === null}
                showProjection={availability.projection}
                showRisk={availability.risk}
                showAttendance={availability.attendance}
                finalView={partial === 'final'}
                onClick={() => onSelect(student.carnet)}
              />
            ))}
          </TableBody>
        </Table>
      </div>

      {students.length === 0 && (
        <div className="text-center text-sm text-slate-500 py-8">
          No hay estudiantes que coincidan con la búsqueda o los filtros.
        </div>
      )}
    </>
  );
}
