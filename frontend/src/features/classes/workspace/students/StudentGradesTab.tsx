import { Card, CardContent } from '@/shared/ui/card';
import { evaluationPath } from '@/features/classes/lib/paths';
import { partialLabel } from '@/features/classes/lib/format';
import { academicRiskLabel } from '@/features/classes/lib/risk';
import { StudentGradesCard } from './StudentCards';
import { StudentGoalCard } from './StudentGoalCard';
import { InsightRow, riskTone } from './StudentInsightRow';
import type { StudentPageData } from './useStudentPageData';

export function StudentGradesTab({
  data,
  classId,
}: {
  data: StudentPageData;
  classId: string;
}) {
  const {
    course,
    partial1,
    partial2,
    p1Risk,
    finalRisk,
    evaluationStats,
  } = data;

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <StudentGradesCard
          classId={classId}
          ordinal={1}
          title={partialLabel(1)}
          partial={course.partial1}
          student={partial1}
        />
        <StudentGradesCard
          classId={classId}
          ordinal={2}
          title={partialLabel(2)}
          partial={course.partial2}
          student={partial2}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <StudentGoalCard data={data} />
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
                label="Riesgo final"
                value={academicRiskLabel(finalRisk)}
                tone={riskTone(finalRisk)}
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
      </div>
    </>
  );
}
