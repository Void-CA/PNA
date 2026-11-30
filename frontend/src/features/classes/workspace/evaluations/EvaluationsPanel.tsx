import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpDown, ClipboardList, Maximize2 } from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { fmtNumber, fmtScore } from '@/shared/lib/format';
import type { EvaluationSummary, PartialAnalysis } from '@/features/classes/contracts/gradebook';

interface EvaluationsPanelProps {
  partial: PartialAnalysis | null;
  onSelect: (evaluation: EvaluationSummary) => void;
}

export function EvaluationsPanel({ partial, onSelect }: EvaluationsPanelProps) {
  if (!partial) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-16 text-center">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
            <ClipboardList size={26} />
          </div>
          <h3 className="text-lg font-bold text-slate-800 mt-4">
            Parcial sin evaluaciones
          </h3>
          <p className="text-sm text-slate-500 mt-1">
            Importa el archivo de notas de este parcial para ver sus evaluaciones.
          </p>
        </CardContent>
      </Card>
    );
  }

  const applied = partial.evaluations.filter((evaluation) => evaluation.applied);
  const average = applied.length
    ? applied.reduce((sum, evaluation) => sum + (evaluation.average ?? 0), 0) / applied.length
    : null;
  const chartData = applied.map((evaluation) => {
    const maximo = evaluation.max_score ?? 0;
    const promedio = evaluation.average ?? 0;
    return {
      id: evaluation.id,
      name: shortName(evaluation.name),
      promedio,
      faltante: Math.max(0, maximo - promedio),
      maximo,
    };
  });

  const openEvaluation = (entry: unknown) => {
    const id = (entry as { payload?: { id?: string } } | undefined)?.payload?.id;
    const evaluation = partial.evaluations.find((item) => item.id === id);
    if (evaluation) onSelect(evaluation);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900">Evaluaciones</h2>
          <p className="text-sm text-slate-500">
            {partial.evaluations.length} columnas · {applied.length} aplicadas · máximo{' '}
            {fmtScore(partial.class.declared_total)} puntos
          </p>
        </div>
        <div className="text-sm text-slate-500">
          Promedio de las evaluaciones aplicadas:{' '}
          <span className="font-bold text-slate-900">{fmtNumber(average, 1)}</span>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Promedio y faltante por evaluación</CardTitle>
          <p className="text-xs text-slate-500">
            La barra completa equivale al máximo de la evaluación; la parte clara es
            lo que falta para alcanzarlo. Haz clic en una barra para abrir la
            evaluación.
          </p>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 16, left: 0, bottom: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11 }}
                  interval={0}
                  angle={-20}
                  dy={8}
                />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip content={<EvaluationTooltip />} />
                <Legend />
                <Bar
                  dataKey="promedio"
                  name="Promedio"
                  stackId="evaluacion"
                  fill="#4f46e5"
                  cursor="pointer"
                  onClick={openEvaluation}
                />
                <Bar
                  dataKey="faltante"
                  name="Faltante"
                  stackId="evaluacion"
                  fill="#c4b5fd"
                  radius={[4, 4, 0, 0]}
                  cursor="pointer"
                  onClick={openEvaluation}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Evaluación</TableHead>
              <TableHead className="text-right">Promedio</TableHead>
              <TableHead className="text-right">Desv. est.</TableHead>
              <TableHead className="text-right">Máx. posible</TableHead>
              <TableHead className="text-right">Entregas</TableHead>
              <TableHead className="text-right">Faltantes</TableHead>
              <TableHead className="text-right">Estado</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {partial.evaluations.map((evaluation) => (
              <TableRow
                key={evaluation.id}
                className="cursor-pointer hover:bg-indigo-50/40"
                onClick={() => onSelect(evaluation)}
              >
                <TableCell className="font-semibold text-slate-800">
                  {evaluation.name}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {fmtNumber(evaluation.average, 2)}
                </TableCell>
                <TableCell className="text-right font-mono text-slate-500">
                  {fmtNumber(evaluation.std_dev, 2)}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {fmtScore(evaluation.max_score)}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {evaluation.evaluated_count}
                </TableCell>
                <TableCell className="text-right font-mono text-slate-500">
                  {evaluation.missing_count}
                </TableCell>
                <TableCell className="text-right">
                  <Badge variant={evaluation.applied ? 'success' : 'secondary'}>
                    {evaluation.applied ? 'Aplicada' : 'Pendiente'}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="sm">
                    <Maximize2 size={14} />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="text-[11px] text-slate-500 flex items-center gap-1">
        <ArrowUpDown size={11} /> Haz clic en una evaluación para ver su distribución y notas
        por estudiante.
      </div>
    </div>
  );
}

interface EvaluationChartDatum {
  name: string;
  promedio: number;
  faltante: number;
  maximo: number;
}

function EvaluationTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ payload: EvaluationChartDatum }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const datum = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs shadow-lg">
      <div className="font-semibold text-slate-800">{label ?? datum.name}</div>
      <div className="mt-1 text-slate-600">
        Promedio: <span className="font-semibold">{fmtNumber(datum.promedio, 1)}</span>
      </div>
      <div className="text-slate-600">
        Faltante: <span className="font-semibold">{fmtNumber(datum.faltante, 1)}</span>
      </div>
      <div className="text-slate-500">
        Máximo: <span className="font-semibold">{fmtNumber(datum.maximo, 1)}</span>
      </div>
    </div>
  );
}

function shortName(name: string): string {
  return name.length > 14 ? `${name.slice(0, 12)}…` : name;
}
