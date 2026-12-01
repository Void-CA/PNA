import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface StudentProgressPoint {
  /** Clave única del punto; el eje X no usa la etiqueta visible. */
  key: string;
  /** Etiqueta compacta del eje X. */
  label: string;
  /** Etiqueta completa para el tooltip. */
  fullLabel: string;
  score: number | null;
  classAverage: number | null;
}

export function StudentProgressChart({ data }: { data: StudentProgressPoint[] }) {
  const labels = new Map(data.map((point) => [point.key, point.label]));
  const horizontalLabels = data.length <= 4;

  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 12, right: 18, left: 0, bottom: horizontalLabels ? 8 : 16 }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="key"
            tick={{ fontSize: 10 }}
            interval={0}
            angle={horizontalLabels ? 0 : -35}
            dy={horizontalLabels ? 8 : 10}
            height={horizontalLabels ? 32 : 68}
            tickFormatter={(value) => labels.get(String(value)) ?? String(value)}
          />
          <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
          <Tooltip
            formatter={(value, name) => [
              `${Number(value ?? 0).toFixed(1)}%`,
              String(name ?? ''),
            ]}
            labelFormatter={(value, payload) => {
              const point = payload?.[0]?.payload as
                | StudentProgressPoint
                | undefined;
              return point?.fullLabel ?? String(value);
            }}
            contentStyle={{ borderRadius: 10, borderColor: '#e2e8f0', fontSize: 12 }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <ReferenceLine
            y={70}
            stroke="#f43f5e"
            strokeDasharray="4 4"
            label={{ value: '70%', position: 'insideTopRight', fontSize: 10, fill: '#e11d48' }}
          />
          <Line
            type="monotone"
            dataKey="score"
            name="Estudiante"
            stroke="#4f46e5"
            strokeWidth={2.5}
            dot={{ r: 3 }}
            connectNulls={false}
          />
          <Line
            type="monotone"
            dataKey="classAverage"
            name="Promedio de clase"
            stroke="#94a3b8"
            strokeWidth={1.8}
            strokeDasharray="5 4"
            dot={false}
            connectNulls={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
