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
import { fmtPercent, fmtScore } from '@/shared/lib/format';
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
              : 'No quedan puntos por disputar o falta una escala de puntos para calcular escenarios.'}
          </p>
        </CardContent>
      </Card>
    );
  }

  const provisional = projection.scenarios.some(
    (scenario) => scenario.provisional,
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <CardTitle>Escenarios al cierre del segundo parcial</CardTitle>
          {provisional && <Badge variant="warning">Provisional</Badge>}
        </div>
        <p className="text-xs text-slate-500">
          No son predicciones. Umbral usa el mínimo exacto; conservador y
          favorable usan los percentiles 25 y 75 de las tasas del grupo; central
          repite la tasa actual del estudiante.
        </p>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Escenario</TableHead>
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
                  <div>{fmtScore(scenario.np2_final)}</div>
                  {scenario.rate !== null && (
                    <div className="text-[10px] text-slate-400">
                      {fmtPercent(scenario.rate * 100, 0)} de lo restante
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {fmtScore(scenario.final_grade)}
                </TableCell>
                <TableCell>
                  <div className={resultClass(scenario)}>
                    {resultLabel(scenario)}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="px-4 py-3 text-[11px] text-slate-500">
          Cada fila supone que el estudiante gana la tasa indicada sobre todos los
          puntos que aún puede disputar. Si el parcial está abierto, los escenarios
          son condicionales.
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

function resultClass(scenario: ProjectionScenario): string {
  if (scenario.passed === null) return 'text-slate-400';
  return scenario.passed ? 'text-emerald-700' : 'text-rose-700';
}
