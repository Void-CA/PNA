import { Info } from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { fmtNumber, fmtPercent } from '@/shared/lib/format';
import type {
  ConsistencyBand,
  MetricNote,
  StudentConsistency,
} from '@/features/classes/contracts/analytics';

const BAND: Record<
  ConsistencyBand,
  { label: string; variant: 'success' | 'warning' | 'secondary' | 'outline' }
> = {
  stable: { label: 'Estable', variant: 'success' },
  moderate: { label: 'Moderada', variant: 'warning' },
  variable: { label: 'Variable', variant: 'secondary' },
  unknown: { label: 'Sin datos', variant: 'outline' },
};

const NOTE_LABELS: Partial<Record<MetricNote, string>> = {
  insufficient_sample: 'Menos de tres evaluaciones utilizables',
  low_coverage: 'Participación menor al 60% de las evaluaciones',
  max_inferred: 'Algún máximo se infirió por observación',
  max_unknown: 'Algún máximo no está disponible',
  zero_variance: 'Sin variación entre evaluaciones',
  ceiling: 'Al menos la mitad de las notas está en el máximo',
  floor: 'Al menos la mitad de las notas está en el mínimo',
  all_zero: 'Incluye una evaluación con todos los puntajes en cero (posiblemente no realizada)',
  pending_evaluations: 'Hay evaluaciones pendientes: la consistencia es provisional',
  structure_unknown: 'No se declaró el total planificado del parcial',
};

export function ConsistencyTable({
  rows,
  onOpenStudent,
}: {
  rows: StudentConsistency[];
  onOpenStudent: (carnet: string) => void;
}) {
  if (rows.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Consistencia del rendimiento</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-500">
            No hay evaluaciones suficientes para calcular la consistencia.
          </p>
        </CardContent>
      </Card>
    );
  }

  const sorted = [...rows].sort((left, right) => {
    const leftSd = left.sd_pct ?? -1;
    const rightSd = right.sd_pct ?? -1;
    return rightSd - leftSd;
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Consistencia del rendimiento</CardTitle>
        <p className="text-xs text-slate-500">
          Desviación estándar de los porcentajes normalizados de las evaluaciones
          ordinarias. El examen se analiza aparte como checkpoint integrador.
          Estable ≤ 10, moderada 10–20, variable &gt; 20. El percentil indica la
          posición de la desviación dentro del grupo: mayor percentil, más
          variable que el resto.
        </p>
      </CardHeader>
      <CardContent className="p-0">
        <div className="max-h-[480px] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-white">
              <TableRow>
                <TableHead>Estudiante</TableHead>
                <TableHead className="text-right">Evaluaciones</TableHead>
                <TableHead className="text-right">Media</TableHead>
                <TableHead className="text-right">Desv.</TableHead>
                <TableHead className="text-right">Rango</TableHead>
                <TableHead className="text-right">Percentil</TableHead>
                <TableHead>Bandas</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((student) => {
                const band = BAND[student.band];
                const notes = student.notes
                  .map((note) => NOTE_LABELS[note])
                  .filter((label): label is string => Boolean(label));
                return (
                  <TableRow
                    key={student.carnet}
                    role="link"
                    tabIndex={0}
                    aria-label={`Abrir ficha de ${student.name}`}
                    onClick={() => onOpenStudent(student.carnet)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onOpenStudent(student.carnet);
                      }
                    }}
                    className="cursor-pointer hover:bg-indigo-50/40 focus-visible:bg-indigo-50/60 focus-visible:outline-none"
                  >
                    <TableCell>
                      <div className="font-semibold text-slate-800">
                        {student.name}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400">
                        {student.carnet}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="font-mono">
                        {student.evaluations_used}/{student.ordinary_count}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {fmtPercent(student.coverage * 100, 0)}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {fmtPercent(student.mean_pct, 1)}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {fmtNumber(student.sd_pct, 1)}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {fmtPercent(student.range_pct, 1)}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {student.sd_percentile === null
                        ? '—'
                        : `P${fmtNumber(student.sd_percentile, 0)}`}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant={band.variant}
                          className="whitespace-nowrap text-[10px]"
                        >
                          {band.label}
                        </Badge>
                        {student.validity !== 'valid' && (
                          <Badge variant="outline" className="text-[10px]">
                            {student.validity === 'provisional'
                              ? 'Prov.'
                              : student.validity === 'insufficient'
                                ? 'Insuf.'
                                : 'N/A'}
                          </Badge>
                        )}
                        {notes.length > 0 && (
                          <span
                            title={notes.join('. ')}
                            aria-label={notes.join('. ')}
                            className="inline-flex"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <Info size={13} className="shrink-0 text-slate-400" />
                          </span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <p className="px-4 py-3 text-[11px] text-slate-500">
          La desviación estándar se calcula sobre porcentajes normalizados, no sobre
          puntos crudos, para que una evaluación de 5 puntos no pese distinto que
          una de 30. No mide calidad pedagógica ni esfuerzo.
        </p>
      </CardContent>
    </Card>
  );
}
