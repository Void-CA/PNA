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
} from './studentRows';
import { StudentRowView } from './StudentRowView';
import { SortButton } from './StudentsUi';

export function StudentsTable({
  students,
  compact,
  showNeeded,
  partial,
  sort,
  onSort,
  onSelect,
}: {
  students: StudentRow[];
  compact: boolean;
  showNeeded: boolean;
  partial: PartialSelection;
  sort: StudentSort;
  onSort: (key: SortKey) => void;
  onSelect: (carnet: string) => void;
}) {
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
              {!compact && (
                <>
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
                </>
              )}
              <TableHead className="text-center" aria-sort={ariaSortFor(sort, 'final')}>
                <SortButton
                  label="Final"
                  direction={activeDirection('final')}
                  onClick={() => onSort('final')}
                  center
                />
              </TableHead>
              {showNeeded && (
                <TableHead className="min-w-[132px] text-center">
                  Para el segundo parcial
                </TableHead>
              )}
              <TableHead className="text-center" aria-sort={ariaSortFor(sort, 'risk')}>
                <SortButton
                  label={
                    partial === 'final'
                      ? 'Riesgo final'
                      : partial === 1
                        ? 'Riesgo · primer parcial'
                        : 'Riesgo acumulado'
                  }
                  direction={activeDirection('risk')}
                  onClick={() => onSort('risk')}
                  center
                />
              </TableHead>
              <TableHead
                className="min-w-[132px] text-center"
                aria-sort={ariaSortFor(sort, 'attendance')}
              >
                <SortButton
                  label={
                    partial === 'final'
                      ? 'Asistencia · primer y segundo parcial'
                      : `Asistencia · ${partialLabel(partial).toLowerCase()}`
                  }
                  direction={activeDirection('attendance')}
                  onClick={() => onSort('attendance')}
                  center
                />
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.map((student) => (
              <StudentRowView
                key={student.carnet}
                student={student}
                compact={compact}
                showNeeded={showNeeded}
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
