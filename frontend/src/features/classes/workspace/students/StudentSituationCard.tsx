import { Badge } from '@/shared/ui/badge';
import { Card, CardContent } from '@/shared/ui/card';
import { fmtNumber, fmtScore } from '@/shared/lib/format';
import { PASSING_SCORE } from '@/features/classes/lib/risk';
import type {
  ProjectionStatus,
  StudentProjection,
} from '@/features/classes/contracts/analytics';
import { ProjectionStatusBadge } from '@/features/classes/components/ProjectionStatusBadge';
import { buildStudentSituation } from './studentSituation';
import type { StudentPageData } from './useStudentPageData';

const TONE_DOT: Record<string, string> = {
  approved: 'bg-emerald-500',
  failed: 'bg-rose-500',
  assured: 'bg-emerald-700',
  feasible: 'bg-emerald-400',
  conditional: 'bg-amber-400',
  risky: 'bg-orange-500',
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
  const definitive = situation.kind === 'definitive';
  const projectionStatus: ProjectionStatus | null =
    projection?.status ?? (definitive ? 'definitive' : null);

  return (
    <Card>
      <CardContent className="p-[var(--card-pad)]">
        <div className="text-[length:var(--label-size)] font-bold uppercase tracking-wider text-slate-500">
          {situation.title}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${TONE_DOT[situation.tone] ?? TONE_DOT.unknown}`}
            aria-hidden
          />
          <span className="text-2xl font-black text-slate-900">
            {situation.headline}
          </span>
          {projectionStatus && (
            <ProjectionStatusBadge status={projectionStatus} />
          )}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          {situation.detail}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge variant="outline">
            Primer parcial {fmtScore(situation.np1)}
          </Badge>
          <Badge variant="outline">
            Segundo parcial {fmtScore(situation.np2)}
          </Badge>
          {definitive ? (
            <>
              <Badge
                variant={situation.tone === 'approved' ? 'success' : 'destructive'}
              >
                Final {fmtScore(data.student.final_grade)}
              </Badge>
              <Badge variant="secondary">Mínimo {PASSING_SCORE}</Badge>
            </>
          ) : (
            situation.pending !== null &&
            (situation.needRemaining === null ||
              situation.needRemaining > 0) && (
              <Badge variant="warning">
                Por definir {fmtNumber(situation.pending, 0)} pts
              </Badge>
            )
          )}
        </div>
      </CardContent>
    </Card>
  );
}
