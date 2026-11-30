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

import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { classOverviewPath } from '@/features/classes/lib/paths';

export function FinalComparisonChart({
  classId,
  comparison,
}: {
  classId: string;
  comparison: {
    name: string;
    promedio: number;
    partial: 1 | 2 | 'final';
  }[];
}) {
  const navigate = useNavigate();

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
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={comparison}
              margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar
                dataKey="promedio"
                fill="#4f46e5"
                radius={[6, 6, 0, 0]}
                cursor="pointer"
                onClick={(entry) => {
                  const partial = (
                    entry as { payload?: { partial?: 1 | 2 | 'final' } }
                  ).payload?.partial;
                  if (partial) {
                    navigate(classOverviewPath(classId, { partial }));
                  }
                }}
              >
                {comparison.map((entry, index) => (
                  <Cell
                    key={entry.name}
                    fill={index === 2 ? '#0ea5e9' : '#6366f1'}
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
