import { useNavigate } from 'react-router-dom';

import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { studentsPath } from '@/features/classes/lib/paths';
import { Histogram, StatusChart } from './OverviewCharts';

export function FinalOverviewCharts({
  classId,
  distribution,
  outcomeData,
}: {
  classId: string;
  distribution: { label: string; count: number; range: string }[];
  outcomeData: {
    name: string;
    value: number;
    color: string;
    range: string;
  }[];
}) {
  const navigate = useNavigate();

  return (
    <div className="grid lg:grid-cols-7 gap-5">
      <Card className="lg:col-span-4">
        <CardHeader>
          <CardTitle>Distribución de la nota final</CardTitle>
          <p className="text-xs text-slate-500">
            Rangos de 0 a 100 puntos. Haz clic en un rango para ver esos estudiantes.
          </p>
        </CardHeader>
        <CardContent>
          <Histogram
            data={distribution}
            color="#0ea5e9"
            onSelect={(range) =>
              navigate(studentsPath(classId, { partial: 'final', range }))
            }
          />
        </CardContent>
      </Card>
      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Resultado del curso</CardTitle>
          <p className="text-xs text-slate-500">
            Aprobado si la nota final llega a 70. La asistencia se evalúa aparte.
            Haz clic en un resultado para filtrar estudiantes.
          </p>
        </CardHeader>
        <CardContent>
          <StatusChart
            data={outcomeData}
            onSelect={(datum) => {
              if (datum.range) {
                navigate(
                  studentsPath(classId, {
                    partial: 'final',
                    range: datum.range,
                  }),
                );
              }
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
