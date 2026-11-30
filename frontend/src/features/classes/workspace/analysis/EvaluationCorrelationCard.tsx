import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { compactEvaluationLabels } from '@/features/classes/lib/evaluationLabels';
import type { EvaluationAnalysisRow } from './analysisData';
import { EmptyData } from './AnalysisUi';

interface CorrelatedEvaluation extends EvaluationAnalysisRow {
  correlation: { r: number; n: number };
}

export function EvaluationCorrelationCard({
  rows,
  onOpenEvaluation,
}: {
  rows: CorrelatedEvaluation[];
  onOpenEvaluation: (entry: unknown) => void;
}) {
  const labels = compactEvaluationLabels(rows.map((row) => row.name));
  const labelByKey = new Map(
    rows.map((row, index) => [row.id, labels[index]]),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 size={17} className="text-indigo-600" /> Relación evaluación–nota
        </CardTitle>
        <p className="text-xs text-slate-500">
          Correlación de cada evaluación con la nota del parcial. Cerca de 1 indica
          que quienes rinden mejor en esa evaluación también tienen mejor nota global.
          Haz clic en una barra para abrir la evaluación.
        </p>
      </CardHeader>
      <CardContent>
        {rows.length > 0 ? (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={rows.map((row, index) => ({
                  id: row.id,
                  key: row.id,
                  label: labels[index],
                  r: row.correlation.r,
                }))}
                margin={{ top: 8, right: 12, left: 0, bottom: 28 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="key"
                  tick={{ fontSize: 10 }}
                  interval={0}
                  angle={-22}
                  dy={8}
                  height={50}
                  tickFormatter={(value) =>
                    labelByKey.get(String(value)) ?? String(value)
                  }
                />
                <YAxis domain={[-1, 1]} tick={{ fontSize: 11 }} />
                <ReferenceLine y={0} stroke="#94a3b8" />
                <Tooltip
                  labelFormatter={(value) =>
                    labelByKey.get(String(value)) ?? String(value)
                  }
                  formatter={(value) => [Number(value).toFixed(2), 'Correlación']}
                />
                <Bar
                  dataKey="r"
                  radius={[4, 4, 0, 0]}
                  cursor="pointer"
                  onClick={onOpenEvaluation}
                >
                  {rows.map((row) => (
                    <Cell
                      key={row.id}
                      fill={row.correlation.r >= 0 ? '#4f46e5' : '#f43f5e'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyData text="Se necesitan al menos 10 estudiantes con nota en la evaluación y en el parcial." />
        )}
      </CardContent>
    </Card>
  );
}
