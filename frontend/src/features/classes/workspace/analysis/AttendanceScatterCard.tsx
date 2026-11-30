import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { ScatterChart as ScatterIcon } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { fmtNumber, fmtPercent } from '@/shared/lib/format';
import { ATTENDANCE_MIN_PCT } from '@/features/classes/lib/risk';
import type { AttendancePair } from './analysisData';
import { EmptyData } from './AnalysisUi';

export function AttendanceScatterCard({
  pairs,
  correlation,
  onOpenStudent,
}: {
  pairs: AttendancePair[];
  correlation: { r: number; n: number } | null;
  onOpenStudent: (entry: unknown) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ScatterIcon size={17} className="text-indigo-600" /> Asistencia y nota final
        </CardTitle>
        <p className="text-xs text-slate-500">
          Cada punto es un estudiante. La línea roja marca la nota mínima de 70 y la
          vertical el {ATTENDANCE_MIN_PCT}% de asistencia. Haz clic en un punto para
          abrir su ficha.
        </p>
      </CardHeader>
      <CardContent>
        {pairs.length >= 10 ? (
          <>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    type="number"
                    dataKey="x"
                    name="Asistencia"
                    unit="%"
                    domain={[0, 100]}
                    tick={{ fontSize: 11 }}
                  />
                  <YAxis
                    type="number"
                    dataKey="y"
                    name="Nota final"
                    domain={[0, 100]}
                    tick={{ fontSize: 11 }}
                  />
                  <ZAxis range={[55, 55]} />
                  <ReferenceLine y={70} stroke="#f43f5e" strokeDasharray="4 4" />
                  <ReferenceLine
                    x={ATTENDANCE_MIN_PCT}
                    stroke="#94a3b8"
                    strokeDasharray="4 4"
                  />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3' }}
                    formatter={(value, name) => [
                      `${Number(value).toFixed(1)}%`,
                      String(name),
                    ]}
                    labelFormatter={() => ''}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const point = payload[0].payload as {
                        name: string;
                        carnet: string;
                        x: number;
                        y: number;
                      };
                      return (
                        <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs shadow-lg">
                          <div className="font-semibold text-slate-800">
                            {point.name}
                          </div>
                          <div className="text-slate-400 font-mono">{point.carnet}</div>
                          <div className="mt-1 text-slate-600">
                            Asistencia {fmtPercent(point.x, 1)}
                          </div>
                          <div className="text-slate-600">
                            Nota final {fmtNumber(point.y, 1)}
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Scatter
                    data={pairs}
                    fill="#4f46e5"
                    cursor="pointer"
                    onClick={onOpenStudent}
                  />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>
                Relación: {correlation ? fmtNumber(correlation.r, 2) : '—'}
              </span>
              <span>{pairs.length} estudiantes</span>
            </div>
          </>
        ) : (
          <EmptyData text="Se necesitan al menos 10 estudiantes con asistencia y nota final." />
        )}
      </CardContent>
    </Card>
  );
}
