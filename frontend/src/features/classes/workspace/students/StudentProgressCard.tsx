import { partialLabel } from '@/features/classes/lib/format';
import { Card, CardContent } from '@/shared/ui/card';
import { StudentProgressChart } from './StudentProgressChart';
import type { StudentProgressPoint } from './StudentProgressChart';

export function StudentProgressCard({
  data,
  ordinal,
}: {
  data: StudentProgressPoint[];
  ordinal: 1 | 2;
}) {
  const partialName = partialLabel(ordinal).toLowerCase();

  return (
    <Card>
      <CardContent className="p-[var(--card-pad)]">
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h3 className="font-bold text-slate-900">
              Evaluaciones del {partialName}
            </h3>
            <p className="text-xs text-slate-500">
              Porcentaje obtenido en cada evaluación frente al promedio de la clase.
            </p>
          </div>
          <span className="text-[11px] text-slate-500">Línea 70%</span>
        </div>
        {data.length > 0 ? (
          <StudentProgressChart data={data} />
        ) : (
          <div className="py-10 text-center text-sm text-slate-500">
            Sin evaluaciones aplicadas para graficar en este parcial.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
