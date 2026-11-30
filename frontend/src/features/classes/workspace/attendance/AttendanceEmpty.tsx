import { CalendarCheck } from 'lucide-react';

import { Card, CardContent } from '@/shared/ui/card';
import { partialLabel } from '@/features/classes/lib/format';

export function NoAttendanceData() {
  return (
    <Card className="border-dashed">
      <CardContent className="py-16 text-center">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
          <CalendarCheck size={26} />
        </div>
        <h3 className="text-lg font-bold text-slate-800 mt-4">
          Parcial sin asistencia
        </h3>
        <p className="text-sm text-slate-500 mt-1">
          Importa el archivo de asistencia de este parcial para ver las sesiones.
        </p>
      </CardContent>
    </Card>
  );
}

export function EmptyParcialAttendance({ ordinal }: { ordinal: 1 | 2 }) {
  return (
    <Card className="border-dashed">
      <CardContent className="py-12 text-center">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
          <CalendarCheck size={22} />
        </div>
        <h3 className="text-base font-bold text-slate-800 mt-3">
          {partialLabel(ordinal)} sin asistencia
        </h3>
        <p className="text-sm text-slate-500 mt-1">
          Importa la asistencia de este parcial para ver sus sesiones.
        </p>
      </CardContent>
    </Card>
  );
}
