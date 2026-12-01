import { Link } from 'react-router-dom';
import { ChevronRight, Info } from 'lucide-react';

import { CollapsibleAlert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';
import type {
  ClassProjection,
  MetricNote,
  PartialEvaluationAnalytics,
  ProjectionStatus,
  StudentProjection,
} from '@/features/classes/contracts/analytics';
import {
  PROJECTION_DOT_CLASSES,
  PROJECTION_HINTS,
  PROJECTION_LABELS,
  commonRemainingRange,
  fmtProjectionPoints,
  fmtRemainingRange,
  projectionRemainingLabel,
  type RemainingRange,
} from '@/features/classes/lib/projection';

const NOTE_LABELS: Partial<Record<MetricNote, string>> = {
  pending_evaluations: 'Hay evaluaciones pendientes: el estado puede cambiar',
  structure_unknown: 'No hay una escala de puntos común para calcular la exigencia',
  planned_mismatch: 'El total observado no coincide con el total planificado',
  weight_assumed: 'No hay una escala de puntos común; no se puede calcular la exigencia',
  low_coverage: 'El estudiante no tiene registro completo en el segundo parcial',
};

export function ProjectionTable({
  projection,
  analytics,
  hasPartial1,
  advanced,
  onOpenStudent,
}: {
  projection: ClassProjection | null;
  analytics: PartialEvaluationAnalytics | null;
  hasPartial1: boolean;
  advanced: boolean;
  onOpenStudent: (carnet: string) => void;
}) {
  if (!hasPartial1) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-12 text-center">
          <h3 className="text-lg font-bold text-slate-800">
            La proyección necesita el primer parcial
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Sin la nota del primer parcial no se pueden calcular los puntos que
            faltan ni la exigencia del segundo parcial.
          </p>
          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link to="/import">Importar archivos</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!projection) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Proyección del curso</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-500">
            No hay datos suficientes para proyectar el curso.
          </p>
        </CardContent>
      </Card>
    );
  }

  const counts = projection.students.reduce(
    (accumulator, student) => {
      accumulator[student.status] += 1;
      return accumulator;
    },
    {
      definitive: 0,
      assured: 0,
      feasible: 0,
      conditional: 0,
      risky: 0,
      impossible: 0,
      unknown: 0,
    } satisfies Record<ProjectionStatus, number>,
  );

  const likelyNotApplied =
    projection.partial2_status === 'open'
      ? (analytics?.evaluations.filter((evaluation) => evaluation.all_zero).length ?? 0)
      : 0;
  const commonRemaining = commonRemainingRange(projection.students);
  const showRemainingColumn = commonRemaining === null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {projection.phase === 'partial1'
            ? 'Proyección del curso'
            : 'Proyección al cierre del segundo parcial'}
        </CardTitle>
        <p className="text-xs text-slate-500">
          Necesita = puntos que faltan para alcanzar la nota mínima de
          aprobación. Quedan = puntos que el estudiante todavía puede ganar; si
          son iguales para todo el grupo se muestran una sola vez arriba y, si
          varían, en su columna. Exigencia = necesidad sobre puntos restantes.{' '}
          {advanced
            ? projection.phase === 'partial1'
              ? 'El percentil y los escenarios de cierre se calculan cuando exista el segundo parcial.'
              : 'Percentil = posición del NP2 requerido en la distribución del segundo parcial; solo se calcula si el parcial está completo.'
            : 'Activa «Análisis avanzado» para ver la nota final y el percentil requerido.'}{' '}
          La proyección no es una predicción.
        </p>
      </CardHeader>
      <CardContent className="p-0">
        <ProjectionBanner
          projection={projection}
          likelyNotApplied={likelyNotApplied}
          commonRemaining={commonRemaining}
          evaluatedWeight={analytics?.evaluated_weight ?? projection.observed_weight}
        />
        {likelyNotApplied > 0 && (
          <CollapsibleAlert
            compact
            className="rounded-none border-x-0 border-t-0 shadow-none"
            title={
              likelyNotApplied === 1
                ? 'Una evaluación con todos los puntajes en 0 se trata como pendiente'
                : `${likelyNotApplied} evaluaciones con todos los puntajes en 0 se tratan como pendientes`
            }
          >
            No se cuentan como puntos perdidos; la proyección las considera
            pendientes. Revisá la fuente si esperabas que estuvieran aplicadas.
          </CollapsibleAlert>
        )}
        <div className="flex flex-wrap gap-2 border-b border-slate-100 px-4 py-2 text-[11px] text-slate-500">
          <span>Imposible {counts.impossible}</span>
          <span>·</span>
          <span>Riesgoso {counts.risky}</span>
          <span>·</span>
          <span>Condicional {counts.conditional}</span>
          <span>·</span>
          <span>Asequible {counts.feasible}</span>
          <span>·</span>
          <span>Asegurado {counts.assured}</span>
          <span>·</span>
          <span>Sin datos {counts.unknown}</span>
          <span>·</span>
          <span>Definitivo {counts.definitive}</span>
          {projection.partial1_status !== 'closed' && (
            <>
              <span>·</span>
              <span className="text-amber-700">
                Primer parcial abierto: el resultado final no es definitivo
              </span>
            </>
          )}
        </div>
        <div className="max-h-[560px] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-white">
              <TableRow>
                <TableHead>Estudiante</TableHead>
                <TableHead className="text-right">NP1</TableHead>
                <TableHead className="text-right">NP2</TableHead>
                {advanced && <TableHead className="text-right">Final</TableHead>}
                <TableHead className="text-right">Necesita</TableHead>
                {showRemainingColumn && (
                  <TableHead className="text-right">Quedan</TableHead>
                )}
                <TableHead className="text-right">Exigencia</TableHead>
                {advanced && (
                  <TableHead className="text-right">Percentil</TableHead>
                )}
                <TableHead>Estado</TableHead>
                <TableHead className="w-8" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {projection.students.map((student) => {
                const label = PROJECTION_LABELS[student.status];
                const dot = PROJECTION_DOT_CLASSES[student.status];
                const notes = notesFor(student);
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
                    <TableCell className="text-right font-mono">
                      {fmtScore(student.np1)}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {fmtScore(student.np2_current)}
                    </TableCell>
                    {advanced && (
                      <TableCell
                        className={`text-right font-mono ${
                          student.status !== 'definitive' ||
                          student.passed === null
                            ? 'text-slate-400'
                            : student.passed
                              ? 'text-emerald-700'
                              : 'text-rose-700'
                        }`}
                      >
                        {student.status === 'definitive'
                          ? fmtScore(student.final_grade)
                          : '—'}
                      </TableCell>
                    )}
                    <TableCell className="text-right font-mono">
                      {student.status === 'definitive'
                        ? '—'
                        : fmtProjectionPoints(student.need_remaining)}
                    </TableCell>
                    {showRemainingColumn && (
                      <TableCell className="text-right font-mono">
                        {projectionRemainingLabel(student)}
                      </TableCell>
                    )}
                    <TableCell className="text-right font-mono">
                      {rateLabel(student)}
                    </TableCell>
                    {advanced && (
                      <TableCell className="text-right">
                        {student.required_percentile === null ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <div
                            title={`NP2 requerido en el percentil ${fmtNumber(
                              student.required_percentile,
                              0,
                            )} de la distribución del segundo parcial (n=${student.percentile_n})`}
                          >
                            <div className="font-mono">
                              P{fmtNumber(student.required_percentile, 0)}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              n={student.percentile_n}
                              {student.percentile_provisional ? ' · prov.' : ''}
                            </div>
                          </div>
                        )}
                      </TableCell>
                    )}
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <span
                          title={PROJECTION_HINTS[student.status]}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-slate-700"
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${dot}`}
                            aria-hidden
                          />
                          {label}
                        </span>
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
                    <TableCell>
                      <ChevronRight
                        size={15}
                        className="ml-auto text-slate-300"
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <p className="px-4 py-3 text-[11px] text-slate-500">
          Asegurado: ya alcanzó la nota mínima de aprobación. Asequible: falta
          menos de 1 punto o necesita hasta la mitad de los puntos que quedan.
          Condicional: necesita más de la mitad y hasta tres cuartos. Riesgoso:
          necesita más de tres cuartos, pero todavía puede alcanzar. Imposible:
          ni siquiera ganando todos los puntos restantes alcanza la nota mínima
          de aprobación. La exigencia se calcula sobre los puntos que aún puede
          ganar. Abre la ficha de un estudiante para ver los escenarios de
          cierre. El resultado es definitivo solo cuando ambos parciales tienen
          examen registrado.
        </p>
      </CardContent>
    </Card>
  );
}

function ProjectionBanner({
  projection,
  likelyNotApplied,
  commonRemaining,
  evaluatedWeight,
}: {
  projection: ClassProjection;
  likelyNotApplied: number;
  commonRemaining: RemainingRange | null;
  evaluatedWeight: number;
}) {
  const observed = `${fmtNumber(evaluatedWeight, 0)} pts evaluados`;
  const planned =
    projection.planned_total === null
      ? 'sin total planificado'
      : `de ${fmtNumber(projection.planned_total, 0)} pts planificados`;

  if (projection.phase === 'partial1') {
    return (
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/50 px-4 py-2.5 text-xs text-slate-600">
        <span className="font-semibold text-slate-700">
          {projection.partial1_status === 'open'
            ? 'Primer parcial en curso.'
            : 'Primer parcial cerrado.'}
        </span>
        <span>
          La proyección incluye los puntos pendientes del primer parcial y los
          100 puntos del segundo. El resultado todavía no es definitivo.
        </span>
      </div>
    );
  }

  if (projection.partial2_status === 'closed') {
    const partial1Open = projection.partial1_status !== 'closed';
    return (
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/50 px-4 py-2.5 text-xs text-slate-600">
        <span className="font-semibold text-slate-700">
          Segundo parcial cerrado.
        </span>
        <span>
          {observed} {planned}.{' '}
          {partial1Open ? (
            <span className="text-amber-800">
              El primer parcial no tiene examen registrado; el resultado final no
              es definitivo.
            </span>
          ) : (
            'Las filas «Definitivo» muestran el resultado final.'
          )}
        </span>
      </div>
    );
  }

  if (projection.data_status === 'partial') {
    return (
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/50 px-4 py-2.5 text-xs text-slate-600">
        <span className="font-semibold text-slate-700">
          Segundo parcial en curso.
        </span>
        <span>
          {observed} {planned}
          {commonRemaining !== null
            ? ` · quedan ${fmtRemainingRange(
                commonRemaining.min,
                commonRemaining.max,
              )} pts en juego`
            : ' · los puntos restantes varían por estudiante'}
          . Los estados se recalculan con los puntos restantes.
        </span>
      </div>
    );
  }

  if (projection.data_status === 'unknown') {
    return (
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/50 px-4 py-2.5 text-xs text-slate-600">
        <span className="font-semibold text-slate-700">
          Sin escala de puntos.
        </span>
        <span>
          {observed}. No hay una escala de puntos común entre las evaluaciones; no
          se pueden calcular los puntos pendientes.
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/50 px-4 py-2.5 text-xs text-slate-600">
      <span className="font-semibold text-slate-700">
        Segundo parcial completo, sin examen.
      </span>
      <span>
        {observed} {planned}.{' '}
        {likelyNotApplied > 0
          ? 'Las evaluaciones con todos los puntajes en 0 se siguen considerando pendientes.'
          : 'No se esperan más puntos, pero el examen no tiene notas mayores que 0; el parcial sigue en curso.'}
        {commonRemaining !== null && commonRemaining.max > 0 && (
          <>
            {' '}
            Quedan{' '}
            {fmtRemainingRange(commonRemaining.min, commonRemaining.max)} pts en
            juego.
          </>
        )}
      </span>
    </div>
  );
}

function rateLabel(student: StudentProjection): string {
  if (student.need_remaining !== null && student.need_remaining <= 0) {
    return '—';
  }
  const low = student.required_rate_low;
  const high = student.required_rate_high;
  if (low === null && high === null) return '—';
  if (low !== null && high !== null) {
    return `${fmtPercent(low * 100, 0)}–${fmtPercent(high * 100, 0)}`;
  }
  if (low !== null) return `≥ ${fmtPercent(low * 100, 0)}`;
  return `≤ ${fmtPercent((high ?? 0) * 100, 0)}`;
}

function notesFor(student: StudentProjection): string[] {
  return student.notes
    .map((note) => NOTE_LABELS[note])
    .filter((label): label is string => Boolean(label));
}
