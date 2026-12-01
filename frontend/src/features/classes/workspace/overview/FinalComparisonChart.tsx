import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { fmtNumber } from '@/shared/lib/format';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { classOverviewPath } from '@/features/classes/lib/paths';

export function FinalComparisonChart({
  classId,
  comparison,
}: {
  classId: string;
  comparison: {
    name: string;
    promedio: number | null;
    partial: 1 | 2 | 'final';
  }[];
}) {
  const navigate = useNavigate();
  const chartData = comparison.filter(
    (
      entry,
    ): entry is { name: string; promedio: number; partial: 1 | 2 | 'final' } =>
      entry.promedio !== null,
  );
  const missing = comparison
    .filter((entry) => entry.promedio === null)
    .map((entry) => entry.name);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Comparativa de parciales</CardTitle>
        <p className="text-xs text-slate-500">
          La nota final es el promedio de la nota del primer parcial y la del
          segundo. Haz clic en un parcial para abrir su resumen.
        </p>
      </CardHeader>
      <CardContent>
        {chartData.length > 0 && (
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
              <Tooltip
                formatter={(value) =>
                  value === null || value === undefined
                    ? 'Sin datos'
                    : fmtNumber(Number(value), 1)
                }
              />
              <Bar
                dataKey="promedio"
                fill="#4f46e5"
                radius={[6, 6, 0, 0]}
                cursor="pointer"
                isAnimationActive={false}
                maxBarSize={120}
                onClick={(entry) => {
                  const partial = (
                    entry as { payload?: { partial?: 1 | 2 | 'final' } }
                  ).payload?.partial;
                  if (partial) {
                    navigate(classOverviewPath(classId, { partial }));
                  }
                }}
              >
                {chartData.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={entry.partial === 'final' ? '#0ea5e9' : '#6366f1'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        )}
        {missing.length > 0 && (
          <p className="mt-2 text-[11px] text-slate-500">
            Sin promedio para graficar: {missing.join(', ')}.
          </p>
        )}
        {chartData.length === 0 && (
          <p className="mt-2 text-[11px] text-slate-500">
            No hay promedios disponibles para comparar.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
