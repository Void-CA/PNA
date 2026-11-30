import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import type { PartialSelection } from '../../contracts/selection';
import type { SortKey, StudentRow } from './studentRows';
import { StudentRowView } from './StudentRowView';
import { SortButton } from './StudentsUi';

export function StudentsTable({
  students,
  compact,
  showNeeded,
  partial,
  onSort,
  onSelect,
}: {
  students: StudentRow[];
  compact: boolean;
  showNeeded: boolean;
  partial: PartialSelection;
  onSort: (key: SortKey) => void;
  onSelect: (carnet: string) => void;
}) {
  return (
    <>
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-32">Carnet</TableHead>
              <TableHead>
                <SortButton label="Nombre" onClick={() => onSort('name')} />
              </TableHead>
              {!compact && (
                <>
                  <TableHead
                    className="text-center cursor-pointer"
                    onClick={() => onSort('np1')}
                  >
                    <SortButton label="P1" onClick={() => onSort('np1')} center />
                  </TableHead>
                  <TableHead
                    className="text-center cursor-pointer"
                    onClick={() => onSort('np2')}
                  >
                    <SortButton label="P2" onClick={() => onSort('np2')} center />
                  </TableHead>
                </>
              )}
              <TableHead
                className="text-center cursor-pointer"
                onClick={() => onSort('final')}
              >
                <SortButton label="Final" onClick={() => onSort('final')} center />
              </TableHead>
              {showNeeded && <TableHead className="text-center">Para P2</TableHead>}
              <TableHead
                className="text-center cursor-pointer"
                onClick={() => onSort('risk')}
              >
                <SortButton
                  label={
                    partial === 'final'
                      ? 'Riesgo final'
                      : partial === 1
                        ? 'Riesgo P1'
                        : 'Riesgo acumulado'
                  }
                  onClick={() => onSort('risk')}
                  center
                />
              </TableHead>
              <TableHead
                className="text-center cursor-pointer"
                onClick={() => onSort('attendance')}
              >
                <SortButton
                  label={partial === 'final' ? 'Asistencia P1 / P2' : `Asist. P${partial}`}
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
