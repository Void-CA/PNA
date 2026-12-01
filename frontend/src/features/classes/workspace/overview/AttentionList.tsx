import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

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
  academicRiskLabel,
  academicRiskText,
  attendanceRightShortLabel,
  attendanceRightText,
  courseOutcomeLabel,
} from '@/features/classes/lib/risk';
import { ProjectionStatusBadge } from '@/features/classes/components/ProjectionStatusBadge';

import type { AttentionItem } from './overviewData';

export function AttentionList({
  title,
  note,
  items,
  emptyText,
  emptyAction,
  academicMode = 'risk',
  showAcademic = true,
  showAttendance = true,
  onOpen,
}: {
  title: string;
  note?: ReactNode;
  items: AttentionItem[];
  emptyText: string;
  emptyAction?: ReactNode;
  academicMode?: 'risk' | 'projection' | 'outcome';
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
                {showAcademic && (
                  <TableHead>
                    {academicMode === 'projection'
                      ? 'Proyección'
                      : academicMode === 'outcome'
                        ? 'Resultado'
                        : 'Rendimiento'}
                  </TableHead>
                )}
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
                        {academicMode === 'projection' ? (
                          student.projectionStatus ? (
                            <ProjectionStatusBadge
                              status={student.projectionStatus}
                            />
                          ) : (
                            <span className="text-xs font-bold text-slate-700">
                              {student.projectionLabel ?? 'Sin datos'}
                            </span>
                          )
                        ) : academicMode === 'outcome' ? (
                          <span
                            className={`text-xs font-bold ${
                              student.outcome === 'approved'
                                ? 'text-emerald-700'
                                : student.outcome === 'failed'
                                  ? 'text-rose-700'
                                  : 'text-slate-500'
                            }`}
                          >
                            {student.outcome
                              ? courseOutcomeLabel(student.outcome)
                              : 'Sin datos'}
                          </span>
                        ) : (
                          <span
                            title={academicRiskTitle(student)}
                            className={`text-xs font-bold ${academicRiskText(
                              student.academicRisk,
                            )}`}
                          >
                            {academicRiskLabel(student.academicRisk)}
                          </span>
                        )}
                        <span className="text-xs text-slate-500">
                          {student.academicDetail}
                        </span>
                      </div>
                    </TableCell>
                  )}
                  {showAttendance && (
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wide ${attendanceRightText(
                            student.attendanceRight,
                          )}`}
                        >
                          {attendanceRightShortLabel(student.attendanceRight)}
                        </span>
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
    ? 'Rendimiento calculado con la nota final'
    : 'Rendimiento calculado con los puntos evaluados del parcial';
}
