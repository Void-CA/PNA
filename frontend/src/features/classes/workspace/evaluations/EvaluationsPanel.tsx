import { ArrowUpDown, ClipboardList, Maximize2 } from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Alert } from '@/shared/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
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
import {
  buildEvaluationChartData,
  type EvaluationChartDatum,
} from '@/features/classes/lib/evaluationChartData';
import { EvaluationRangeChart } from '@/features/classes/workspace/EvaluationRangeChart';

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

  const applied = partial.evaluations.filter((evaluation) => evaluation.applied);
  const likelyNotApplied = partial.evaluations.filter(
    (evaluation) => evaluation.all_zero,
  );
  const average = applied.length
    ? applied.reduce((sum, evaluation) => sum + (evaluation.average ?? 0), 0) / applied.length
    : null;
  const chartData = buildEvaluationChartData(partial.evaluations);
  const orderedEvaluations = [...partial.evaluations].sort((left, right) => {
    if (left.kind !== right.kind) {
      return left.kind === 'exam' ? -1 : 1;
    }
    return left.position - right.position;
  });

  const openEvaluation = (datum: EvaluationChartDatum) => {
    const evaluation = partial.evaluations.find((item) => item.id === datum.id);
    if (evaluation) onSelect(evaluation);
  };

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

      {likelyNotApplied.length > 0 && (
        <Alert
          tone="warning"
          compact
          title="Evaluaciones probablemente no realizadas"
        >
          {likelyNotApplied.map((evaluation) => evaluation.name).join(', ')}:{' '}
          todos los estudiantes tienen 0. Confirma si ya se aplicaron antes de
          interpretar sus promedios o incluirlas en el avance.
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Promedio y rango por evaluación</CardTitle>
          <p className="text-xs text-slate-500">
            La barra sólida es el promedio; la banda clara va de la nota
            mínima a la máxima observada, en % del máximo de la evaluación. El
            examen se muestra en azul. Haz clic en una fila para abrir la
            evaluación.
          </p>
        </CardHeader>
        <CardContent>
          {applied.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500">
              Todavía no hay evaluaciones aplicadas en este parcial. Cuando se
              registre al menos una nota, aparecerá aquí el promedio y el rango
              por evaluación.
            </div>
          ) : (
            <EvaluationRangeChart
              data={chartData}
              onOpenEvaluation={openEvaluation}
            />
          )}
        </CardContent>
      </Card>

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
              {orderedEvaluations.map((evaluation) => (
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
                    {evaluation.missing_count}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge
                      variant={
                        evaluation.applied
                          ? 'success'
                          : evaluation.all_zero
                            ? 'warning'
                            : 'secondary'
                      }
                      title={
                        evaluation.all_zero
                          ? 'Todos los puntajes están en 0. Es probable que la evaluación aún no se haya realizado.'
                          : undefined
                      }
                    >
                      {evaluation.applied
                        ? 'Aplicada'
                        : evaluation.all_zero
                          ? 'Posiblemente no realizada'
                          : 'Pendiente'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm">
                      <Maximize2 size={14} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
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
