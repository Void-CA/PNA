import { Card, CardContent } from '@/shared/ui/card';
import { StudentProgressChart } from './StudentProgressChart';
import type { StudentPageData } from './useStudentPageData';

export function StudentProgressCard({ data }: { data: StudentPageData }) {
  return (
    <Card>
      <CardContent className="p-[var(--card-pad)]">
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h3 className="font-bold text-slate-900">Evolución del rendimiento</h3>
            <p className="text-xs text-slate-500">
              Porcentaje obtenido en cada evaluación frente al promedio de la clase.
            </p>
          </div>
          <span className="text-[11px] text-slate-500">Línea 70%</span>
        </div>
        {data.progress.length > 0 ? (
          <StudentProgressChart data={data.progress} />
        ) : (
          <div className="py-10 text-center text-sm text-slate-500">
            Sin evaluaciones aplicadas para graficar.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
