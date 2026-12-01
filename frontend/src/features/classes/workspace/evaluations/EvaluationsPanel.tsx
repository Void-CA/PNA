import { ArrowUpDown, ClipboardList, Maximize2 } from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { CollapsibleAlert } from '@/shared/ui/alert';
import { Card, CardContent } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { fmtNumber, fmtScore } from '@/shared/lib/format';
import type { EvaluationSummary, PartialAnalysis } from '@/features/classes/contracts/gradebook';
import { buildEvaluationDistributions } from '@/features/classes/lib/evaluationDistribution';

interface EvaluationsPanelProps {
  partial: PartialAnalysis | null;
  onSelect: (evaluation: EvaluationSummary) => void;
}

export function EvaluationsPanel({
  partial,
  onSelect,
}: EvaluationsPanelProps) {
  if (!partial) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-16 text-center">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
            <ClipboardList size={26} />
          </div>
          <h3 className="text-lg font-bold text-slate-800 mt-4">
            Parcial sin evaluaciones
          </h3>
          <p className="text-sm text-slate-500 mt-1">
            Importa el archivo de notas de este parcial para ver sus evaluaciones.
          </p>
        </CardContent>
      </Card>
    );
  }

  const distributions = buildEvaluationDistributions(partial);
  const distributionById = new Map(
    distributions.map((distribution) => [distribution.id, distribution]),
  );

  const applied = partial.evaluations.filter((evaluation) => evaluation.applied);
  const allZero = partial.evaluations.filter(
    (evaluation) => evaluation.all_zero,
  );
  const average = applied.length
    ? applied.reduce(
        (sum, evaluation) => sum + (evaluation.average ?? 0),
        0,
      ) / applied.length
    : null;
  const orderedEvaluations = [...partial.evaluations].sort((left, right) => {
    if (left.kind !== right.kind) {
      return left.kind === 'exam' ? -1 : 1;
    }
    return left.position - right.position;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900">Evaluaciones</h2>
          <p className="text-sm text-slate-500">
            {partial.evaluations.length}{' '}
            {partial.evaluations.length === 1 ? 'evaluación' : 'evaluaciones'} ·
            máximo {fmtScore(partial.class.declared_total)} puntos
          </p>
        </div>
        <div className="text-sm text-slate-500">
          Promedio de las evaluaciones aplicadas:{' '}
          <span className="font-bold text-slate-900">{fmtNumber(average, 1)}</span>
        </div>
      </div>

      {allZero.length > 0 && (
        <CollapsibleAlert
          compact
          title={
            allZero.length === 1
              ? `${allZero[0].name} tiene todos los puntajes en 0`
              : `${allZero.length} evaluaciones tienen todos los puntajes en 0`
          }
        >
          <div className="space-y-2">
            {allZero.length > 1 && (
              <ul className="space-y-0.5">
                {allZero.map((evaluation) => (
                  <li key={evaluation.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(evaluation)}
                      className="rounded text-left font-semibold text-amber-800 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50"
                    >
                      {evaluation.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p>
              Puede deberse a una evaluación realizada con resultados 0, una
              evaluación no realizada o una importación incompleta. Revisá la
              fuente antes de interpretar sus promedios o incluir estas
              evaluaciones en el avance.
            </p>
          </div>
        </CollapsibleAlert>
      )}

      <div className="space-y-2">
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Evaluación</TableHead>
                <TableHead className="text-right">Promedio</TableHead>
                <TableHead className="text-right">Desv. est.</TableHead>
                <TableHead className="text-right">Máx. posible</TableHead>
                <TableHead className="text-right">Entregas</TableHead>
                <TableHead className="text-right">Sin nota</TableHead>
                <TableHead className="text-right">Estado</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {orderedEvaluations.map((evaluation) => {
                const diagnostics = distributionById.get(
                  evaluation.id,
                )?.diagnostics;
                const missing = diagnostics?.missingCount ?? evaluation.missing_count;
                const labels = diagnostics?.labelCount ?? 0;
                const withdrawn = diagnostics?.withdrawnCount ?? 0;
                const anomalies = diagnostics?.anomalyCount ?? 0;

                return (
                  <TableRow
                    key={evaluation.id}
                    className="cursor-pointer hover:bg-indigo-50/40"
                    onClick={() => onSelect(evaluation)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800">
                          {evaluation.name}
                        </span>
                        {evaluation.kind === 'exam' && (
                          <Badge variant="info">Examen</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {fmtNumber(evaluation.average, 2)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-slate-500">
                      {fmtNumber(evaluation.std_dev, 2)}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {fmtScore(evaluation.max_score)}
                      {evaluation.max_score_source === 'observed' && (
                        <span
                          className="ml-0.5 text-amber-600"
                          title="Máximo inferido del mejor puntaje observado"
                        >
                          *
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {evaluation.evaluated_count}
                    </TableCell>
                    <TableCell className="text-right font-mono text-slate-500">
                      {missing}
                      {labels > 0 && (
                        <span className="ml-1 text-[10px] text-slate-400">
                          {labels} etiq.
                        </span>
                      )}
                      {withdrawn > 0 && (
                        <span className="ml-1 text-[10px] text-slate-400">
                          {withdrawn} RM
                        </span>
                      )}
                      {anomalies > 0 && (
                        <span className="ml-1 text-[10px] text-amber-600">
                          {anomalies} anom.
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {evaluation.applied ? (
                        <Badge variant="success">Aplicada</Badge>
                      ) : evaluation.all_zero ? (
                        <Badge
                          variant="warning"
                          title="Puede ser una evaluación realizada con resultados 0, no realizada o una importación incompleta."
                        >
                          Todos en 0
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Sin notas</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm">
                        <Maximize2 size={14} />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        {orderedEvaluations.some(
          (evaluation) => evaluation.max_score_source === 'observed',
        ) && (
          <p className="text-[11px] text-slate-500">
            * Máximo inferido del mejor puntaje observado.
          </p>
        )}
      </div>

      <div className="text-[11px] text-slate-500 flex items-center gap-1">
        <ArrowUpDown size={11} /> Haz clic en una evaluación para ver su distribución y notas
        por estudiante.
      </div>
    </div>
  );
}
