import { useNavigate } from 'react-router-dom';

import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { studentsPath } from '@/features/classes/lib/paths';
import { Histogram, StatusChart } from './OverviewCharts';

export function PartialOverviewCharts({
  classId,
  ordinal,
  distribution,
  statusMode,
  statusData,
  expectedTotal,
}: {
  classId: string;
  ordinal: 1 | 2;
  distribution: { label: string; count: number; range: string }[];
  statusMode: 'risk' | 'projection';
  statusData: {
    name: string;
    value: number;
    color: string;
    key: string;
  }[];
  expectedTotal: number;
}) {
  const navigate = useNavigate();

  return (
    <div className="grid lg:grid-cols-7 gap-5">
      <Card className="lg:col-span-4">
        <CardHeader>
          <CardTitle>Distribución del parcial</CardTitle>
          <p className="text-xs text-slate-500">
            Porcentaje de avance de cada estudiante sobre {expectedTotal} puntos.
            Haz clic en un rango para ver esos estudiantes.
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

      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>
            {statusMode === 'projection'
              ? 'Proyección del segundo parcial'
              : ordinal === 1
                ? 'Riesgo académico del parcial'
                : 'Riesgo académico desde el segundo parcial'}
          </CardTitle>
          <p className="text-xs text-slate-500">
            {statusMode === 'projection'
              ? 'Asegurado, Asequible, Condicional, Riesgoso o Imposible según la exigencia sobre los puntos que quedan. Haz clic en un estado para filtrar estudiantes.'
              : 'Bandas 70 / 60 / 50 sobre el porcentaje evaluado o la nota final. Haz clic en una banda para filtrar estudiantes.'}
          </p>
        </CardHeader>
        <CardContent>
          <StatusChart
            data={statusData}
            onSelect={(datum) => {
              if (!datum.key) return;
              navigate(
                studentsPath(
                  classId,
                  statusMode === 'projection'
                    ? { partial: ordinal, projection: datum.key }
                    : { partial: ordinal, risk: datum.key },
                ),
              );
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
