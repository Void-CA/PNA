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
import { fmtPercent } from '@/shared/lib/format';
import type { EvaluationAnalysisRow } from './analysisData';

export function EvaluationDifficultyTable({
  rows,
  onOpen,
}: {
  rows: EvaluationAnalysisRow[];
  onOpen: (id: string) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Dificultad y aprobación por evaluación</CardTitle>
        <p className="text-xs text-slate-500">
          Dificultad = promedio obtenido ÷ máximo posible. Haz clic en una fila
          para abrir la evaluación.
        </p>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Evaluación</TableHead>
              <TableHead className="text-right">Dificultad</TableHead>
              <TableHead className="text-right">≥60%</TableHead>
              <TableHead className="text-right">Entregas</TableHead>
              <TableHead className="w-8" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.id}
                role="link"
                tabIndex={0}
                aria-label={`Abrir evaluación ${row.name}`}
                onClick={() => onOpen(row.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onOpen(row.id);
                  }
                }}
                className="group cursor-pointer hover:bg-indigo-50/40"
              >
                <TableCell className="font-medium text-slate-700">{row.name}</TableCell>
                <TableCell className="text-right font-mono">
                  {fmtPercent(row.difficulty, 1)}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {fmtPercent(row.passRate, 1)}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {fmtPercent(row.delivery, 0)}
                </TableCell>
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
      </CardContent>
    </Card>
  );
}
