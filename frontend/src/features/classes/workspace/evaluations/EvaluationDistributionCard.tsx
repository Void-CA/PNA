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

import { Badge } from '@/shared/ui/badge';
import { Card, CardContent } from '@/shared/ui/card';
import { fmtScore } from '@/shared/lib/format';

export function EvaluationDistributionCard({
  distribution,
  maxScore,
}: {
  distribution: { label: string; count: number }[];
  maxScore: number | null;
}) {
  return (
    <Card className="xl:col-span-2">
      <CardContent className="p-[var(--card-pad)]">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900">Distribución de notas</h3>
            <p className="text-xs text-slate-500">
              Porcentaje de la nota máxima obtenida por cada estudiante.
            </p>
          </div>
          <Badge variant="secondary">Máx. {fmtScore(maxScore)}</Badge>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={distribution}
              margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10 }}
                interval={0}
                angle={-20}
                dy={8}
                height={42}
              />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {distribution.map((entry) => (
                  <Cell
                    key={entry.label}
                    fill={entry.label === '90-100%' ? '#0ea5e9' : '#6366f1'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
