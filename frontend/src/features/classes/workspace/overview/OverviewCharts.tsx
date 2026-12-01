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

export function Histogram({
  data,
  color,
  onSelect,
}: {
  data: { label: string; count: number; range: string }[];
  color: string;
  onSelect?: (range: string) => void;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
          <Tooltip />
          <Bar
            dataKey="count"
            fill={color}
            radius={[4, 4, 0, 0]}
            cursor={onSelect ? 'pointer' : undefined}
            onClick={(entry) => {
              const range = (
                entry as { payload?: { range?: string } }
              ).payload?.range;
              if (range) onSelect?.(range);
            }}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StatusChart({
  data,
  onSelect,
}: {
  data: {
    name: string;
    value: number;
    color: string;
    key?: string;
    risk?: string;
    range?: string;
  }[];
  onSelect?: (datum: { key?: string; risk?: string; range?: string }) => void;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="name"
            width={92}
            tick={{ fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip />
          <Bar
            dataKey="value"
            radius={[0, 4, 4, 0]}
            cursor={onSelect ? 'pointer' : undefined}
            onClick={(entry) => {
              const payload = (
                entry as {
                  payload?: { key?: string; risk?: string; range?: string };
                }
              ).payload;
              if (payload) onSelect?.(payload);
            }}
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
