import { AlertTriangle } from 'lucide-react';

import { Card, CardContent } from '@/shared/ui/card';

export function NotEnoughData() {
  return (
    <Card className="border-dashed">
      <CardContent className="py-16 text-center">
        <AlertTriangle className="mx-auto text-amber-500" size={30} />
        <h3 className="mt-3 text-lg font-bold text-slate-800">
          Se necesitan más datos
        </h3>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
          El análisis exploratorio se muestra con al menos 10 estudiantes para evitar
          conclusiones poco confiables.
        </p>
      </CardContent>
    </Card>
  );
}

export function NoPartialData() {
  return (
    <Card className="border-dashed">
      <CardContent className="py-16 text-center text-sm text-slate-500">
        No hay notas de parcial para analizar.
      </CardContent>
    </Card>
  );
}
