import { useNavigate } from 'react-router-dom';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { fmtNumber } from '@/shared/lib/format';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { classOverviewPath } from '@/features/classes/lib/paths';

import type { FinalComparisonEntry } from './overviewData';

export function FinalComparisonChart({
  classId,
  comparison,
}: {
  classId: string;
  comparison: FinalComparisonEntry[];
}) {
  const navigate = useNavigate();
  const missing = comparison
    .filter((entry) => entry.average === null)
    .map((entry) => entry.name);
  const hasData = comparison.some((entry) => entry.average !== null);

  const openPartial = (partial: FinalComparisonEntry['partial']) => {
    navigate(classOverviewPath(classId, { partial }));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Comparativa de parciales</CardTitle>
        <p className="text-xs text-slate-500">
          Máximo, promedio y mínimo de los estudiantes con nota en cada parcial.
          La nota final es el promedio de ambos parciales. Haz clic en un punto
          para abrir el resumen del parcial.
        </p>
      </CardHeader>
      <CardContent>
        {hasData ? (
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={comparison}
                margin={{ top: 12, right: 18, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip content={<FinalComparisonTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="max"
                  name="Máximo"
                  stroke="#0ea5e9"
                  strokeWidth={2}
                  dot={<PartialDot color="#0ea5e9" onOpen={openPartial} />}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="average"
                  name="Promedio"
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                  dot={<PartialDot color="#4f46e5" onOpen={openPartial} />}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="min"
                  name="Mínimo"
                  stroke="#f43f5e"
                  strokeWidth={2}
                  dot={<PartialDot color="#f43f5e" onOpen={openPartial} />}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-[11px] text-slate-500">
            No hay notas disponibles para comparar.
          </p>
        )}
        {missing.length > 0 && (
          <p className="mt-2 text-[11px] text-slate-500">
            Sin notas para graficar: {missing.join(', ')}.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function PartialDot({
  cx,
  cy,
  payload,
  color,
  onOpen,
}: {
  cx?: number;
  cy?: number;
  payload?: FinalComparisonEntry;
  color: string;
  onOpen: (partial: FinalComparisonEntry['partial']) => void;
}) {
  if (cx === undefined || cy === undefined) return null;

  return (
    <circle
      cx={cx}
      cy={cy}
      r={4}
      fill={color}
      stroke="#fff"
      strokeWidth={1.5}
      style={{ cursor: payload ? 'pointer' : 'default' }}
      onClick={payload ? () => onOpen(payload.partial) : undefined}
    />
  );
}

function FinalComparisonTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: FinalComparisonEntry }>;
}) {
  if (!active || !payload?.length) return null;

  const datum = payload[0].payload;

  return (
    <div className="w-56 rounded-lg border border-slate-200 bg-white p-3 text-left text-xs font-normal text-slate-600 shadow-xl">
      <div className="font-semibold text-slate-800">{datum.name}</div>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="text-slate-500">Máximo</dt>
        <dd className="text-right font-mono font-semibold text-slate-800">
          {fmtNumber(datum.max, 1)}
        </dd>
        <dt className="text-slate-500">Promedio</dt>
        <dd className="text-right font-mono font-semibold text-slate-800">
          {fmtNumber(datum.average, 1)}
        </dd>
        <dt className="text-slate-500">Mínimo</dt>
        <dd className="text-right font-mono font-semibold text-slate-800">
          {fmtNumber(datum.min, 1)}
        </dd>
        <dt className="text-slate-500">Con nota</dt>
        <dd className="text-right font-mono text-slate-700">{datum.count}</dd>
      </dl>
    </div>
  );
}
