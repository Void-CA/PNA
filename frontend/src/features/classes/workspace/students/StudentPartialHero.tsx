import { Badge } from '@/shared/ui/badge';
import { Card, CardContent } from '@/shared/ui/card';
import { Progress } from '@/shared/ui/progress';
import { fmtNumber, fmtScore } from '@/shared/lib/format';
import { partialLabel } from '@/features/classes/lib/format';
import { buildStudentSituation } from './studentSituation';
import type { PartialOrdinal, StudentPartialView } from './studentPartial';
import type { StudentPageData } from './useStudentPageData';

type StatusBadgeVariant = 'success' | 'warning' | 'secondary';

function statusFor(view: StudentPartialView): {
  label: string;
  variant: StatusBadgeVariant;
} {
  if (!view.partial) {
    return view.attendance
      ? { label: 'Solo asistencia', variant: 'secondary' }
      : { label: 'Sin datos', variant: 'secondary' };
  }
  if (!view.info) {
    return { label: 'Parcial importado', variant: 'secondary' };
  }
  if (view.info.status === 'closed') {
    return {
      label:
        view.info.status_reason === 'exam' ? 'Cerrado por examen' : 'Cerrado',
      variant: 'success',
    };
  }
  return { label: 'En curso', variant: 'warning' };
}

function descriptionFor(view: StudentPartialView): string {
  if (!view.hasGrades) {
    return view.partial && !view.student
      ? 'El estudiante no aparece en la planilla de notas de este parcial.'
      : 'Todavía no hay notas de este parcial.';
  }
  if (!view.hasStudentScores) {
    return view.hasAppliedEvaluations
      ? 'Sin notas registradas para este estudiante en este parcial.'
      : 'Sin evaluaciones aplicadas todavía. Las notas aparecerán al importar o registrar evaluaciones.';
  }
  if (view.student?.in_progress) {
    return 'Parcial en curso: la nota puede cambiar hasta registrar el examen.';
  }
  if (view.info?.status === 'closed') {
    return 'Parcial cerrado: la nota del parcial está completa.';
  }
  return 'Parcial importado.';
}

export function StudentPartialHero({
  data,
  ordinal,
}: {
  data: StudentPageData;
  ordinal: PartialOrdinal;
}) {
  const view = ordinal === 1 ? data.partial1 : data.partial2;
  const status = statusFor(view);
  const inProgress = view.student?.in_progress ?? false;
  const showNp = view.hasGrades && view.hasStudentScores;
  const np = showNp ? fmtScore(view.student?.np) : '—';
  const progress =
    showNp && view.student && view.expectedTotal > 0
      ? Math.min(100, Math.max(0, (view.student.np / view.expectedTotal) * 100))
      : null;
  const deliveriesValue =
    view.stats.applied === 0
      ? '—'
      : `${view.stats.recorded}/${view.stats.applied}`;
  const deliveriesHint =
    view.stats.applied === 0
      ? 'sin evaluaciones aplicadas'
      : view.stats.pending > 0
        ? `${view.stats.pending} pendiente${view.stats.pending === 1 ? '' : 's'}`
        : 'sin pendientes';
  const top = view.student?.top ?? null;
  const percentile = view.student?.percentile ?? null;
  const positionValue = top === null ? '—' : `Top ${top}`;
  const positionHint =
    top === null
      ? 'sin notas aplicadas'
      : [
          percentile === null ? null : `P${Math.round(percentile)}`,
          `${view.rankedCount} con nota`,
          view.topTies !== null && view.topTies > 1
            ? `${view.topTies} empatados`
            : null,
          view.status === 'open' ? 'provisional' : null,
        ]
          .filter(Boolean)
          .join(' · ');

  const situation = buildStudentSituation(data.student, data.projection);
  const securedPass =
    situation.kind === 'projection' &&
    situation.needRemaining !== null &&
    situation.needRemaining <= 0;
  const showClose =
    ordinal === 2 &&
    view.partial !== null &&
    !securedPass &&
    (situation.kind === 'projection' ||
      situation.kind === 'definitive' ||
      (situation.kind === 'pending' &&
        situation.np1 !== null &&
        situation.np2 !== null));

  return (
    <Card>
      <CardContent className="p-[var(--card-pad)]">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[length:var(--label-size)] font-bold uppercase tracking-wider text-slate-500">
                {partialLabel(ordinal)}
              </span>
              <Badge variant={status.variant}>{status.label}</Badge>
              {inProgress && showNp && (
                <Badge variant="outline">Provisional</Badge>
              )}
              {showNp && view.student && (
                <Badge variant="secondary">
                  {view.student.np_source === 'official'
                    ? 'NP oficial'
                    : 'NP calculada'}
                </Badge>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-2">
              <span className="text-3xl font-black text-slate-900">{np}</span>
              <span className="text-sm font-semibold text-slate-500">
                / {fmtScore(view.expectedTotal)}
              </span>
            </div>

            {progress !== null && (
              <Progress value={progress} className="mt-2 w-56" />
            )}

            <p className="mt-2 max-w-xl text-xs leading-relaxed text-slate-500">
              {descriptionFor(view)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <HeroMetric
              label="Posición"
              value={positionValue}
              hint={positionHint}
            />
            <HeroMetric
              label="Perdidos"
              value={fmtNumber(view.student?.lost_points, 0)}
              hint="pts"
            />
            <HeroMetric
              label="Entregas"
              value={deliveriesValue}
              hint={deliveriesHint}
            />
          </div>
        </div>

        {showClose && (
          <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Cierre del curso
            </div>
            <div className="text-sm font-semibold text-slate-800">
              {situation.kind === 'definitive'
                ? `Resultado final: ${situation.headline}`
                : situation.kind === 'pending'
                  ? `Cierre provisional: ${situation.headline}`
                  : situation.headline}
            </div>
            <div className="text-xs leading-relaxed text-slate-500">
              {situation.detail}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function HeroMetric({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="min-w-[6.5rem] rounded-lg border border-slate-100 px-2.5 py-2">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="font-mono text-sm font-bold text-slate-800">{value}</div>
      {hint && <div className="text-[10px] text-slate-400">{hint}</div>}
    </div>
  );
}
