import { useNavigate } from 'react-router-dom';

import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { studentsPath } from '@/features/classes/lib/paths';
import type { AcademicRisk } from '@/features/classes/lib/risk';
import { Histogram, StatusChart } from './OverviewCharts';

export function PartialOverviewCharts({
  classId,
  ordinal,
  distribution,
  riskData,
  riskBasis,
}: {
  classId: string;
  ordinal: 1 | 2;
  distribution: { label: string; count: number; range: string }[];
  riskData: {
    name: string;
    value: number;
    color: string;
    risk: AcademicRisk;
  }[];
  riskBasis: 'partial' | 'final' | 'mixed';
}) {
  const navigate = useNavigate();

  return (
    <div className="grid lg:grid-cols-7 gap-5">
      <Card className="lg:col-span-4">
        <CardHeader>
          <CardTitle>Distribución del parcial</CardTitle>
          <p className="text-xs text-slate-500">
            Porcentaje de avance de cada estudiante sobre los puntos evaluados.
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
            {ordinal === 1
              ? 'Riesgo académico del parcial'
              : riskBasis === 'partial'
                ? 'Riesgo académico del segundo parcial'
                : riskBasis === 'mixed'
                  ? 'Riesgo académico acumulado o del parcial'
                  : 'Riesgo académico desde el segundo parcial'}
          </CardTitle>
          <p className="text-xs text-slate-500">
            {ordinal === 1
              ? 'Bandas 70 / 60 / 50 sobre el porcentaje evaluado. No es el resultado final del curso.'
              : riskBasis === 'partial'
                ? 'Bandas 70 / 60 / 50 sobre el avance del segundo parcial. La nota final todavía requiere el primer parcial.'
                : riskBasis === 'mixed'
                  ? 'Bandas 70 / 60 / 50 sobre la nota final cuando existe; si falta, sobre el avance del segundo parcial.'
                  : 'Bandas 70 / 60 / 50 sobre la nota final (promedio de los dos parciales).'}{' '}
            Haz clic en una banda para filtrar estudiantes.
          </p>
        </CardHeader>
        <CardContent>
          <StatusChart
            data={riskData}
            onSelect={(datum) => {
              if (datum.risk) {
                navigate(
                  studentsPath(classId, {
                    partial: ordinal,
                    risk: datum.risk,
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
