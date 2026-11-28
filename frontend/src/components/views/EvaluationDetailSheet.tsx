import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpDown } from 'lucide-react';

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '../ui/sheet';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import { Badge } from '../ui/badge';
import { ScrollArea } from '../ui/scroll-area';
import { Card, CardContent } from '../ui/card';
import {
  fmtNumber,
  fmtScore,
  gradeValueScore,
  gradeValueText,
} from '../../lib/format';
import type { EvaluationSummary, PartialAnalysis } from '../../types/domain';

interface EvaluationDetailSheetProps {
  evaluation: EvaluationSummary | null;
  partial: PartialAnalysis | null;
  open: boolean;
  onClose: () => void;
}

export function EvaluationDetailSheet({
  evaluation,
  partial,
  open,
  onClose,
}: EvaluationDetailSheetProps) {
  const rows = useMemo(() => {
    if (!evaluation || !partial) return [];
    return partial.students
      .map((student) => {
        const grade = student.grades[evaluation.position];
        return {
          carnet: student.carnet,
          name: student.name,
          score: gradeValueScore(grade),
          text: gradeValueText(grade),
        };
      })
      .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  }, [evaluation, partial]);

  const distribution = useMemo(() => {
    if (!evaluation) return [];
    const max = evaluation.max_score ?? 100;
    const ranges = [
      { label: '0-50%', min: 0, max: 50 },
      { label: '50-60%', min: 50, max: 60 },
      { label: '60-70%', min: 60, max: 70 },
      { label: '70-80%', min: 70, max: 80 },
      { label: '80-90%', min: 80, max: 90 },
      { label: '90-100%', min: 90, max: 100.0001 },
    ];
    return ranges.map((range) => ({
      label: range.label,
      count: rows.filter((row) => {
        if (row.score === null || max <= 0) return false;
        const pct = (row.score / max) * 100;
        return pct >= range.min && pct < range.max;
      }).length,
    }));
  }, [evaluation, rows]);

  if (!open || !evaluation || !partial) {
    return null;
  }

  const aboveAverage = rows.filter(
    (row) => row.score !== null && row.score >= (evaluation.average ?? 0),
  ).length;

  return (
    <Sheet open={open} onOpenChange={(value) => !value && onClose()}>
      <SheetContent className="w-full sm:max-w-2xl p-0 flex flex-col gap-0 bg-slate-50">
        <div className="bg-white p-6 border-b border-slate-200">
          <SheetHeader className="text-left space-y-4">
            <div className="flex justify-between items-start gap-4">
              <div>
                <SheetTitle className="text-2xl font-bold text-slate-900">
                  {evaluation.name}
                </SheetTitle>
                <SheetDescription className="mt-1">
                  Distribución y notas por estudiante
                </SheetDescription>
              </div>
              <Badge variant="secondary" className="text-base px-3 py-1">
                Máx. {fmtScore(evaluation.max_score)}
              </Badge>
            </div>
          </SheetHeader>
        </div>

        <ScrollArea className="flex-1">
          <div className="p-6 space-y-6">
            <div className="grid grid-cols-4 gap-3">
              <MetricCard label="Promedio" value={fmtNumber(evaluation.average, 2)} />
              <MetricCard label="Desv. est." value={fmtNumber(evaluation.std_dev, 2)} />
              <MetricCard label="Entregas" value={String(evaluation.evaluated_count)} />
              <MetricCard label="≥ promedio" value={String(aboveAverage)} />
            </div>

            <Card>
              <CardContent className="p-5">
                <h4 className="font-bold text-sm text-slate-900 mb-1">
                  Distribución del aula
                </h4>
                <p className="text-xs text-slate-500 mb-4">
                  Porcentaje de la nota máxima obtenida.
                </p>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={distribution} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Estudiante</TableHead>
                    <TableHead className="text-right">Nota</TableHead>
                    <TableHead className="text-right">Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => {
                    const good =
                      row.score !== null &&
                      row.score >= (evaluation.average ?? 0);
                    return (
                      <TableRow key={row.carnet}>
                        <TableCell className="font-medium text-slate-800">
                          {row.name}
                          <div className="text-[10px] text-slate-400 font-mono">
                            {row.carnet}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono font-bold text-slate-700">
                          {row.text}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant={good ? 'success' : 'secondary'}>
                            {good ? '≥ promedio' : '< promedio'}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <div className="text-[11px] text-slate-400 flex items-center gap-1">
              <ArrowUpDown size={11} /> {rows.length} estudiantes ·{' '}
              {evaluation.missing_count} sin nota · {evaluation.applied ? 'aplicada' : 'pendiente'}
            </div>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-3 text-center">
        <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
          {label}
        </div>
        <div className="text-xl font-black text-slate-900 mt-1">{value}</div>
      </CardContent>
    </Card>
  );
}
