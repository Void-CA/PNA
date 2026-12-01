import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { fmtPercent, fmtScore } from '@/shared/lib/format';
import {
  fmtProjectionPoints,
  projectionNeedLabel,
} from '@/features/classes/lib/projection';
import type {
  ProjectionScenario,
  ScenarioKind,
  StudentProjection,
} from '@/features/classes/contracts/analytics';

const SCENARIO_LABEL: Record<ScenarioKind, string> = {
  threshold: 'Umbral',
  conservative: 'Conservador',
  central: 'Central',
  favorable: 'Favorable',
};

const SCENARIO_HINT: Record<ScenarioKind, string> = {
  threshold: 'mínimo exacto para 70',
  conservative: 'percentil 25 del grupo',
  central: 'tasa actual del estudiante',
  favorable: 'percentil 75 del grupo',
};

export function StudentScenariosCard({
  projection,
}: {
  projection: StudentProjection | null;
}) {
  if (!projection) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Escenarios al cierre del segundo parcial</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-500">
            No hay datos del segundo parcial para este estudiante.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (projection.phase === 'partial1') {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Proyección del curso</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-500">
            {projectionNeedLabel(projection) ??
              'No hay datos suficientes para proyectar.'}{' '}
            Los escenarios de cierre se calculan cuando exista el segundo
            parcial.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (projection.scenarios.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Escenarios al cierre del segundo parcial</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-500">
            {projection.status === 'definitive'
              ? 'El segundo parcial está cerrado; el resultado es definitivo.'
              : projection.status === 'unknown'
                ? 'No se puede proyectar mientras falte información de un parcial.'
                : projection.remaining_max === null
                  ? 'No se puede proyectar: el estudiante no tiene registro en el segundo parcial.'
                  : 'No quedan puntos por definir en el segundo parcial.'}
          </p>
        </CardContent>
      </Card>
    );
  }

  const remaining = projection.remaining_max;
  const need = projection.need_remaining;
  const rate =
    need !== null && remaining !== null && remaining > 0
      ? need / remaining
      : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Escenarios al cierre del segundo parcial</CardTitle>
        <p className="text-xs text-slate-500">
          {remaining === null
            ? 'No hay una escala de puntos para calcular los escenarios.'
            : `Quedan ${fmtProjectionPoints(remaining)} pts por definir${
                need === null || rate === null || need <= 0
                  ? ''
                  : ` · el umbral exige ${fmtProjectionPoints(
                      need,
                    )} (${fmtPercent(rate * 100, 0)})`
              }.`}{' '}
          No son predicciones: cada fila aplica una tasa a los puntos que quedan.
        </p>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Escenario</TableHead>
              <TableHead className="text-right">Tasa</TableHead>
              <TableHead className="text-right">NP2 final</TableHead>
              <TableHead className="text-right">Final</TableHead>
              <TableHead>Resultado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {projection.scenarios.map((scenario) => (
              <TableRow key={scenario.kind}>
                <TableCell>
                  <div className="font-semibold text-slate-800">
                    {SCENARIO_LABEL[scenario.kind]}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {SCENARIO_HINT[scenario.kind]}
                  </div>
                </TableCell>
                <TableCell className="text-right font-mono">
                  {scenario.rate === null
                    ? '—'
                    : fmtPercent(scenario.rate * 100, 0)}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {fmtScore(scenario.np2_final)}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {fmtScore(scenario.final_grade)}
                </TableCell>
                <TableCell className="text-sm text-slate-700">
                  {resultLabel(scenario)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="px-4 py-3 text-[11px] text-slate-500">
          Si el segundo parcial sigue abierto, los escenarios son condicionales.
          El umbral usa el mínimo exacto para 70; conservador y favorable usan los
          percentiles 25 y 75 de las tasas del grupo; central repite la tasa actual
          del estudiante.
        </p>
      </CardContent>
    </Card>
  );
}

function resultLabel(scenario: ProjectionScenario): string {
  if (scenario.passed === null) return '—';
  if (scenario.passed) return 'Aprobado';
  if (scenario.kind === 'threshold' && scenario.np2_final === null) {
    return 'No alcanza';
  }
  return 'Reprobado';
}
