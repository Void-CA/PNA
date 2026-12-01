import { ChevronRight } from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Card, CardContent } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { fmtPercent } from '@/shared/lib/format';
import type {
  DistributionState,
  MaxConfidence,
} from '@/features/classes/lib/evaluationDistribution';

import type { EvaluationRow } from './evaluationData';

export function EvaluationRankingTable({
  rows,
  state,
  maxConfidence,
  onOpen,
}: {
  rows: EvaluationRow[];
  state: DistributionState;
  maxConfidence: MaxConfidence;
  onOpen: (carnet: string) => void;
}) {
  return (
    <Card className="mt-5">
      <CardContent className="p-0">
        <div className="flex items-center justify-between border-b border-slate-100 px-[var(--card-pad)] py-3">
          <h3 className="font-bold text-slate-900">Ranking de estudiantes</h3>
          <Badge variant="secondary">{rows.length} estudiantes</Badge>
        </div>
        <div className="max-h-[520px] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-white">
              <TableRow>
                <TableHead>Estudiante</TableHead>
                <TableHead className="text-right">Nota</TableHead>
                <TableHead className="text-right">%</TableHead>
                <TableHead className="text-right">Estado</TableHead>
                <TableHead className="w-8" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow
                  key={row.carnet}
                  role="link"
                  tabIndex={0}
                  aria-label={`Abrir ficha de ${row.name}`}
                  onClick={() => onOpen(row.carnet)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onOpen(row.carnet);
                    }
                  }}
                  className="group cursor-pointer hover:bg-indigo-50/40"
                >
                  <TableCell>
                    <div className="font-semibold text-slate-800">{row.name}</div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {row.carnet}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono font-bold text-slate-700">
                    {row.text}
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {row.pct === null ? '—' : fmtPercent(row.pct, 1)}
                  </TableCell>
                  <TableCell className="text-right">
                    <RowStateBadge
                      row={row}
                      state={state}
                      maxConfidence={maxConfidence}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <ChevronRight
                      size={15}
                      className="ml-auto text-slate-300 transition-colors group-hover:text-indigo-500"
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

function RowStateBadge({
  row,
  state,
  maxConfidence,
}: {
  row: EvaluationRow;
  state: DistributionState;
  maxConfidence: MaxConfidence;
}) {
  if (row.state === 'withdrawn') {
    return <Badge variant="secondary">Retirado</Badge>;
  }
  if (row.state === 'absent') {
    return <Badge variant="secondary">No presentado</Badge>;
  }
  if (row.state === 'label') {
    return <Badge variant="info">Etiqueta</Badge>;
  }
  if (row.state === 'not_recorded') {
    return <Badge variant="secondary">Sin nota</Badge>;
  }
  if (maxConfidence === 'unknown') {
    return <Badge variant="secondary">Sin máximo</Badge>;
  }
  if (row.anomaly) {
    return <Badge variant="warning">Fuera de rango</Badge>;
  }
  if (row.pct === null) {
    return <Badge variant="secondary">Sin nota</Badge>;
  }
  if (state === 'all_zero') {
    return <Badge variant="secondary">Sin comparación</Badge>;
  }
  if (state === 'single_value') {
    return <Badge variant="secondary">Valor único</Badge>;
  }
  if (state === 'insufficient') {
    return <Badge variant="secondary">Muestra insuficiente</Badge>;
  }
  return (
    <Badge variant={row.aboveAverage ? 'success' : 'secondary'}>
      {row.aboveAverage ? '≥ promedio' : '< promedio'}
    </Badge>
  );
}
