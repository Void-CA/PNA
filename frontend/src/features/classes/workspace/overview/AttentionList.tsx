import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import {
  academicRiskClass,
  academicRiskLabel,
  attendanceRightClass,
  attendanceRightShortLabel,
} from '@/features/classes/lib/risk';

import type { AttentionItem } from './overviewData';

export function AttentionList({
  title,
  note,
  items,
  emptyText,
  emptyAction,
  showAcademic = true,
  showAttendance = true,
  onOpen,
}: {
  title: string;
  note?: ReactNode;
  items: AttentionItem[];
  emptyText: string;
  emptyAction?: ReactNode;
  showAcademic?: boolean;
  showAttendance?: boolean;
  onOpen: (carnet: string) => void;
}) {
  const showTable = items.length > 0 && (showAcademic || showAttendance);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {note && <p className="text-xs text-slate-500">{note}</p>}
      </CardHeader>
      <CardContent className="p-0">
        {!showTable ? (
          <div className="px-[var(--card-pad)] py-4 text-sm text-slate-500">
            <p>{emptyText}</p>
            {emptyAction && <div className="mt-3">{emptyAction}</div>}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Estudiante</TableHead>
                {showAcademic && <TableHead>Riesgo académico</TableHead>}
                {showAttendance && <TableHead>Asistencia</TableHead>}
                <TableHead className="w-8" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((student) => (
                <TableRow
                  key={student.carnet}
                  role="link"
                  tabIndex={0}
                  aria-label={`Abrir ficha de ${student.name}`}
                  onClick={() => onOpen(student.carnet)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onOpen(student.carnet);
                    }
                  }}
                  className="group cursor-pointer hover:bg-indigo-50/40"
                >
                  <TableCell>
                    <div className="text-sm font-semibold text-slate-800">
                      {student.name}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {student.carnet}
                    </div>
                  </TableCell>
                  {showAcademic && (
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant="outline"
                          title={academicRiskTitle(student)}
                          className={academicRiskClass(student.academicRisk)}
                        >
                          {academicRiskLabel(student.academicRisk)}
                        </Badge>
                        <span className="text-xs text-slate-500">
                          {student.academicDetail}
                        </span>
                      </div>
                    </TableCell>
                  )}
                  {showAttendance && (
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant="outline"
                          className={attendanceRightClass(student.attendanceRight)}
                        >
                          {attendanceRightShortLabel(student.attendanceRight)}
                        </Badge>
                        <span className="text-xs text-slate-500">
                          {student.attendanceDetail}
                        </span>
                      </div>
                    </TableCell>
                  )}
                  <TableCell className="text-right">
                    <ChevronRight
                      size={15}
                      className="ml-auto text-slate-300 transition-colors group-hover:text-indigo-500"
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function academicRiskTitle(student: AttentionItem): string | undefined {
  if (student.academicRisk === 'no_data') return undefined;
  return student.academicRiskBasis === 'final'
    ? 'Riesgo calculado con la nota final'
    : 'Riesgo calculado con el avance del parcial';
}
