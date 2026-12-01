import { Card, CardContent } from '@/shared/ui/card';
import { fmtNumber, fmtScore } from '@/shared/lib/format';
import { PASSING_SCORE } from '@/features/classes/lib/risk';
import type { StudentProjection } from '@/features/classes/contracts/analytics';
import { buildStudentSituation } from './studentSituation';
import type { StudentPageData } from './useStudentPageData';

const TONE_DOT: Record<string, string> = {
  approved: 'bg-emerald-500',
  failed: 'bg-rose-500',
  feasible: 'bg-emerald-500',
  conditional: 'bg-amber-400',
  impossible: 'bg-rose-500',
  unknown: 'bg-slate-300',
};

export function StudentSituationCard({
  data,
  projection,
}: {
  data: StudentPageData;
  projection: StudentProjection | null;
}) {
  const situation = buildStudentSituation(data.student, projection);

  return (
    <Card>
      <CardContent className="p-[var(--card-pad)]">
        <div className="text-[length:var(--label-size)] font-bold uppercase tracking-wider text-slate-500">
          {situation.title}
        </div>

        <div className="mt-2 flex flex-wrap items-baseline gap-2">
          <span
            className={`h-2 w-2 rounded-full ${TONE_DOT[situation.tone] ?? TONE_DOT.unknown}`}
            aria-hidden
          />
          <span className="text-2xl font-black text-slate-900">
            {situation.headline}
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          {situation.detail}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Metric label="Primer parcial" value={fmtScore(situation.np1)} />
          <Metric
            label="Segundo parcial"
            value={fmtScore(situation.np2)}
            hint={
              situation.evaluated === null
                ? undefined
                : `${fmtNumber(situation.evaluated, 0)} evaluados`
            }
          />
          {situation.kind === 'definitive' ? (
            <Metric label="Mínimo" value={String(PASSING_SCORE)} />
          ) : (
            <Metric
              label="Perdidos"
              value={
                situation.lost === null ? '—' : fmtNumber(situation.lost, 0)
              }
            />
          )}
          <Metric
            label={situation.kind === 'definitive' ? 'Final' : 'Por definir'}
            value={
              situation.kind === 'definitive'
                ? fmtScore(data.student.final_grade)
                : situation.pending === null
                  ? '—'
                  : fmtNumber(situation.pending, 0)
            }
          />
        </div>
      </CardContent>
    </Card>
  );
}

function Metric({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-lg border border-slate-100 px-2.5 py-2">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="font-mono text-sm font-bold text-slate-800">{value}</div>
      {hint && <div className="text-[10px] text-slate-400">{hint}</div>}
    </div>
  );
}
