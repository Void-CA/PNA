import { ChevronRight } from 'lucide-react';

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
  EvaluationAnalytics,
  PartialEvaluationAnalytics,
  Validity,
} from '@/features/classes/contracts/analytics';
import { AnalyticsStatusBanner } from './AnalyticsStatusBanner';

const VALIDITY_LABEL: Record<Validity, string> = {
  valid: 'Válida',
  provisional: 'Provisional',
  insufficient: 'Insuficiente',
  not_applicable: 'No aplica',
};

const VALIDITY_VARIANT: Record<
  Validity,
  'success' | 'warning' | 'secondary' | 'outline'
> = {
  valid: 'success',
  provisional: 'warning',
  insufficient: 'secondary',
  not_applicable: 'outline',
};

export function EvaluationOverviewTable({
  data,
  onOpen,
}: {
  data: PartialEvaluationAnalytics | null;
  onOpen: (id: string) => void;
}) {
  if (!data || data.evaluations.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Evaluaciones: pérdida y participación</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-500">
            No hay evaluaciones suficientes para analizar en este parcial.
          </p>
        </CardContent>
      </Card>
    );
  }

  const rows = [...data.evaluations].sort((left, right) => {
    if (left.kind !== right.kind) {
      return left.kind === 'exam' ? -1 : 1;
    }
    const leftShare = left.concentration?.share ?? -1;
    const rightShare = right.concentration?.share ?? -1;
    return rightShare - leftShare;
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Evaluaciones: pérdida y participación</CardTitle>
        <p className="text-xs text-slate-500">
          Dónde se pierden los puntos y qué parte del grupo está evaluada. El
          examen se marca y se muestra primero. Activa «Análisis avanzado» para
          ver asociación, consistencia y rangos de sensibilidad.
        </p>
      </CardHeader>
      <CardContent className="p-0">
        <AnalyticsStatusBanner data={data} />
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Evaluación</TableHead>
              <TableHead className="text-right">Peso</TableHead>
              <TableHead className="text-right">Participación</TableHead>
              <TableHead className="text-right">Déficit</TableHead>
              <TableHead className="text-right">Pérdida</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="w-8" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.id}
                role="link"
                tabIndex={0}
                aria-label={`Abrir evaluación ${row.name}`}
                onClick={() => onOpen(row.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onOpen(row.id);
                  }
                }}
                className="cursor-pointer hover:bg-indigo-50/40 focus-visible:bg-indigo-50/60 focus-visible:outline-none"
              >
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-700">{row.name}</span>
                    {row.kind === 'exam' && (
                      <Badge variant="info">Examen</Badge>
                    )}
                    {row.role === 'component' && (
                      <Badge variant="secondary">Componente</Badge>
                    )}
                    {row.all_zero ? (
                      <Badge
                        variant="warning"
                        title="Todos los puntajes están en 0. Es probable que la evaluación aún no se haya realizado."
                      >
                        Posiblemente no realizada
                      </Badge>
                    ) : row.concentration?.notes.includes('zero_variance') ? (
                      <Badge variant="outline">Sin varianza</Badge>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {row.weight_basis === 'equal'
                    ? 'Igual'
                    : `${fmtNumber(row.weight, 0)} pts`}
                </TableCell>
                <TableCell className="text-right">
                  <div className="font-mono">
                    {fmtPercent(row.coverage * 100, 0)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    n={row.evaluated_count}
                  </div>
                </TableCell>
                <TableCell className="text-right font-mono">
                  {row.role === 'component'
                    ? '—'
                    : fmtPercent(row.deficit_pct, 1)}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {row.concentration?.share === null ||
                  row.concentration === null
                    ? '—'
                    : fmtPercent(row.concentration.share * 100, 1)}
                </TableCell>
                <TableCell>
                  <ConcentrationStatus row={row} />
                </TableCell>
                <TableCell>
                  <ChevronRight
                    size={15}
                    className="ml-auto text-slate-300"
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="px-4 py-3 text-[11px] text-slate-500">
          Déficit = 100% − promedio normalizado. Pérdida = participación en la
          pérdida observada por estudiante matriculado. Una evaluación con
          participación baja o estructura incompleta se muestra como provisional.
          Si todos los puntajes de una evaluación están en cero, confirma si se
          aplicó antes de leer su pérdida.
        </p>
      </CardContent>
    </Card>
  );
}

function ConcentrationStatus({ row }: { row: EvaluationAnalytics }) {
  if (row.role === 'component') {
    return <Badge variant="secondary">Componente</Badge>;
  }
  const validity = row.concentration?.validity ?? 'not_applicable';
  return (
    <Badge variant={VALIDITY_VARIANT[validity]}>{VALIDITY_LABEL[validity]}</Badge>
  );
}
