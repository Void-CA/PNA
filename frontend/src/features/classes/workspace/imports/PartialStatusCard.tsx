import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { fmtNumber } from '@/shared/lib/format';
import type { ClassInconsistency, PartialInfo } from '@/features/classes/contracts/class';

export function PartialStatusCard({
  partials,
  inconsistencies,
}: {
  partials: PartialInfo[];
  inconsistencies: ClassInconsistency[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Estado de los parciales</CardTitle>
        <p className="text-xs text-slate-500">
          Cada parcial vale 100 puntos. Se cierra automáticamente cuando su examen
          tiene al menos una nota mayor que 0; si el examen no existe o todas sus
          notas son 0, sigue en curso.
        </p>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Parcial</TableHead>
              <TableHead>Puntos</TableHead>
              <TableHead>Examen</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {partials.map((partial) => {
              const observed = partial.observed_total;
              const pending = partial.pending_total;
              return (
                <TableRow key={partial.id}>
                  <TableCell className="font-semibold text-slate-800">
                    {partial.label}
                  </TableCell>
                  <TableCell className="text-sm text-slate-600">
                    {observed === null ? (
                      'Sin notas'
                    ) : (
                      <>
                        {fmtNumber(observed, 0)} / {fmtNumber(partial.expected_total, 0)}
                        {pending !== null && pending > 0 && (
                          <span className="ml-1 text-slate-400">
                            · {fmtNumber(pending, 0)} pendientes
                          </span>
                        )}
                      </>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-slate-600">
                    {partial.status_reason === 'exam'
                      ? 'Registrado'
                      : partial.has_grades
                        ? 'Pendiente'
                        : 'Sin datos'}
                  </TableCell>
                  <TableCell className="text-sm font-semibold text-slate-700">
                    {partial.status === 'closed' ? 'Cerrado' : 'En curso'}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {inconsistencies.length > 0 && (
          <div className="space-y-1 border-t border-amber-100 bg-amber-50/50 px-4 py-3">
            {inconsistencies.map((item) => (
              <p key={item.code} className="text-xs text-amber-800">
                {item.message}
              </p>
            ))}
          </div>
        )}
        <p className="px-4 py-3 text-[11px] text-slate-500">
          Cerrar un parcial no recalcula notas: solo indica que el examen ya fue
          calificado. Los puntos pendientes se calculan contra 100.
        </p>
      </CardContent>
    </Card>
  );
}
