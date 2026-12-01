import { Link, useNavigate } from 'react-router-dom';

import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { partialLabel } from '@/features/classes/lib/format';
import { studentsPath } from '@/features/classes/lib/paths';
import { Histogram, StatusChart } from './OverviewCharts';

export function FinalOverviewCharts({
  classId,
  distribution,
  outcomeData,
  finalKnownCount,
  totalCount,
  missingPartial,
}: {
  classId: string;
  distribution: { label: string; count: number; range: string }[];
  outcomeData: {
    name: string;
    value: number;
    color: string;
    range: string;
  }[];
  finalKnownCount: number;
  totalCount: number;
  missingPartial: 1 | 2 | null;
}) {
  const navigate = useNavigate();

  if (finalKnownCount === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-14 text-center">
          <h3 className="text-lg font-bold text-slate-800">Sin nota final todavía</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            {missingPartial
              ? `Falta el ${partialLabel(
                  missingPartial,
                ).toLowerCase()}. La nota final se calcula cuando ambos parciales tienen notas.`
              : 'No hay estudiantes con nota final para graficar.'}
          </p>
          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link to="/import">Importar archivos</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid lg:grid-cols-7 gap-5">
      <Card className="lg:col-span-4">
        <CardHeader>
          <CardTitle>Distribución de la nota final</CardTitle>
          <p className="text-xs text-slate-500">
            Rangos de 0 a 100 puntos. Haz clic en un rango para ver esos estudiantes.
            {finalKnownCount < totalCount
              ? ` ${finalKnownCount} de ${totalCount} estudiantes tienen nota final.`
              : ''}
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
