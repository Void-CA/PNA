import { Card, CardContent } from '@/shared/ui/card';
import { fmtNumber, fmtPercent } from '@/shared/lib/format';
import { evaluationPath } from '@/features/classes/lib/paths';
import { partialLabel } from '@/features/classes/lib/format';
import { academicRiskLabel } from '@/features/classes/lib/risk';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { StudentGradesCard } from './StudentCards';
import { InsightRow, riskTone } from './StudentInsightRow';
import { buildStudentSituation } from './studentSituation';
import type { StudentPageData } from './useStudentPageData';

export function StudentGradesTab({
  data,
  classId,
}: {
  data: StudentPageData;
  classId: string;
}) {
  const { course, partial1, partial2, p1Risk, evaluationStats } = data;
  const { detail } = useClassData();
  const projection =
    detail?.analytics?.projection?.students.find(
      (student) => student.carnet === data.student.carnet,
    ) ?? null;
  const info1 =
    detail?.partials.find((partial) => partial.ordinal === 1) ?? null;
  const info2 =
    detail?.partials.find((partial) => partial.ordinal === 2) ?? null;
  const situation = buildStudentSituation(data.student, projection);
  const projectionLabel =
    situation.kind === 'projection' &&
    situation.tone === 'conditional' &&
    situation.needRemaining !== null &&
    situation.pending !== null
      ? `Necesita ${fmtNumber(situation.needRemaining, 0)} de ${fmtNumber(
          situation.pending,
          0,
        )}${
          situation.requiredRate === null
            ? ''
            : ` (${fmtPercent(situation.requiredRate * 100, 0)})`
        }`
      : situation.headline;

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <StudentGradesCard
          classId={classId}
          ordinal={1}
          title={partialLabel(1)}
          partial={course.partial1}
          student={partial1}
          info={info1}
          analytics={detail?.analytics.partial1 ?? null}
        />
        <StudentGradesCard
          classId={classId}
          ordinal={2}
          title={partialLabel(2)}
          partial={course.partial2}
          student={partial2}
          info={info2}
          analytics={detail?.analytics.partial2 ?? null}
        />
      </div>
      <Card>
        <CardContent className="p-[var(--card-pad)]">
          <h3 className="font-bold text-slate-900 mb-3">Lectura de notas</h3>
          <div className="space-y-2.5 text-sm">
            <InsightRow
              label={`Riesgo · ${partialLabel(1).toLowerCase()}`}
              value={academicRiskLabel(p1Risk)}
              tone={riskTone(p1Risk)}
            />
            <InsightRow
              label={
                data.student.final_is_definitive
                  ? 'Resultado final'
                  : 'Proyección'
              }
              value={
                data.student.final_is_definitive
                  ? situation.headline
                  : projectionLabel
              }
              tone={
                situation.tone === 'approved'
                  ? 'emerald'
                  : situation.tone === 'failed'
                    ? 'rose'
                    : undefined
              }
            />
            <InsightRow
              label="Mejor evaluación"
              value={
                evaluationStats?.best
                  ? `${evaluationStats.best.name} (${evaluationStats.best.pct.toFixed(0)}%)`
                  : '—'
              }
              to={
                evaluationStats?.best
                  ? evaluationPath(classId, evaluationStats.best.id, {
                      partial: evaluationStats.best.partial,
                    })
                  : undefined
              }
            />
            <InsightRow
              label="Evaluación más baja"
              value={
                evaluationStats?.worst
                  ? `${evaluationStats.worst.name} (${evaluationStats.worst.pct.toFixed(0)}%)`
                  : '—'
              }
              to={
                evaluationStats?.worst
                  ? evaluationPath(classId, evaluationStats.worst.id, {
                      partial: evaluationStats.worst.partial,
                    })
                  : undefined
              }
            />
          </div>
        </CardContent>
      </Card>
    </>
  );
}
