import { useNavigate } from 'react-router-dom';

import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { studentsPath } from '@/features/classes/lib/paths';
import type { PartialOverviewStatusMode } from './usePartialOverviewData';
import { Histogram, StatusChart } from './OverviewCharts';

export function PartialOverviewCharts({
  classId,
  ordinal,
  distribution,
  statusMode,
  statusData,
}: {
  classId: string;
  ordinal: 1 | 2;
  distribution: { label: string; count: number; range: string }[];
  statusMode: PartialOverviewStatusMode;
  statusData: {
    name: string;
    value: number;
    color: string;
    key?: string;
    range?: string;
  }[];
}) {
  const navigate = useNavigate();
  const hasStatusChart = statusMode !== 'none';

  return (
    <div className={hasStatusChart ? 'grid lg:grid-cols-7 gap-5' : undefined}>
      <Card className={hasStatusChart ? 'lg:col-span-4' : undefined}>
        <CardHeader>
          <CardTitle>Distribución de notas del parcial</CardTitle>
          <p className="text-xs text-slate-500">
            Rangos de 0 a 100 puntos. Haz clic en un rango para ver esos
            estudiantes.
          </p>
        </CardHeader>
        <CardContent>
          <Histogram
            data={distribution}
            color="#4f46e5"
            onSelect={(range) =>
              navigate(studentsPath(classId, { partial: ordinal, range }))
            }
          />
        </CardContent>
      </Card>

      {hasStatusChart && (
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>
              {statusMode === 'projection'
                ? 'Proyección para aprobar'
                : 'Resultado del curso'}
            </CardTitle>
            <p className="text-xs text-slate-500">
              {statusMode === 'projection'
                ? 'Asegurado, Asequible, Condicional, Riesgoso o Imposible según la exigencia sobre los puntos que quedan. Haz clic en un estado para filtrar estudiantes.'
                : 'Aprobado si la nota final llega a 70. Haz clic en un resultado para filtrar estudiantes.'}
            </p>
          </CardHeader>
          <CardContent>
            <StatusChart
              data={statusData}
              onSelect={(datum) => {
                if (statusMode === 'projection') {
                  if (!datum.key) return;
                  navigate(
                    studentsPath(classId, {
                      partial: ordinal,
                      projection: datum.key,
                    }),
                  );
                  return;
                }
                if (!datum.range) return;
                navigate(
                  studentsPath(classId, {
                    partial: 'final',
                    range: datum.range,
                  }),
                );
              }}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
