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

import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { EvaluationTooltip } from './OverviewCharts';

export function PartialEvaluationChart({
  data,
  onOpenEvaluation,
}: {
  data: {
    id: string;
    name: string;
    promedio: number;
    faltante: number;
    maximo: number;
  }[];
  onOpenEvaluation: (entry: unknown) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Promedio y faltante por evaluación</CardTitle>
        <p className="text-xs text-slate-500">
          La barra completa equivale al máximo de la evaluación; la parte clara es
          lo que falta para alcanzarlo. Haz clic en una evaluación para abrir su
          detalle.
        </p>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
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
                fill="#6366f1"
                cursor="pointer"
                onClick={onOpenEvaluation}
              />
              <Bar
                dataKey="faltante"
                name="Faltante"
                stackId="evaluacion"
                fill="#c4b5fd"
                radius={[4, 4, 0, 0]}
                cursor="pointer"
                onClick={onOpenEvaluation}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
