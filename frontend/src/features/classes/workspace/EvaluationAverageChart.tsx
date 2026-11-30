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

import { fmtNumber } from '@/shared/lib/format';
import type { EvaluationAverageDatum } from '@/features/classes/lib/evaluationChartData';

export function EvaluationAverageChart({
  data,
  onOpenEvaluation,
}: {
  data: EvaluationAverageDatum[];
  onOpenEvaluation: (datum: EvaluationAverageDatum) => void;
}) {
  const labels = new Map(data.map((datum) => [datum.key, datum.label]));
  const openEvaluation = (entry: unknown) => {
    const datum = (entry as { payload?: EvaluationAverageDatum } | undefined)
      ?.payload;
    if (datum) {
      onOpenEvaluation(datum);
    }
  };

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 16, left: 0, bottom: 16 }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="key"
            tick={{ fontSize: 11 }}
            interval={0}
            angle={-20}
            dy={8}
            tickFormatter={(value) => labels.get(String(value)) ?? String(value)}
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
  );
}

function EvaluationTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: EvaluationAverageDatum }>;
}) {
  if (!active || !payload?.length) return null;
  const datum = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs shadow-lg">
      <div className="max-w-64 font-semibold text-slate-800">{datum.fullName}</div>
      <div className="mt-1 text-slate-600">
        Promedio:{' '}
        <span className="font-semibold">{fmtNumber(datum.promedio, 1)}</span>
      </div>
      <div className="text-slate-600">
        Faltante:{' '}
        <span className="font-semibold">{fmtNumber(datum.faltante, 1)}</span>
      </div>
      <div className="text-slate-500">
        Máximo: <span className="font-semibold">{fmtNumber(datum.maximo, 1)}</span>
      </div>
    </div>
  );
}
