import { Card, CardContent } from '@/shared/ui/card';
import { formatDelta } from '@/shared/lib/metrics';
import { evaluationPath, studentsPath } from '@/features/classes/lib/paths';
import { InsightRow } from './StudentInsightRow';
import type { PartialSelection } from '../../contracts/selection';
import type { StudentPageData } from './useStudentPageData';

export function StudentInsightsCard({
  data,
  classId,
  selectedPartial,
}: {
  data: StudentPageData;
  classId: string;
  selectedPartial: PartialSelection;
}) {
  const { evaluationStats, finals, rank, percentile, delta } = data;
  const definitive = data.student.final_is_definitive;

  return (
    <Card>
      <CardContent className="p-[var(--card-pad)]">
        <h3 className="font-bold text-slate-900 mb-3">Insights</h3>
        <div className="space-y-2.5 text-sm">
          {definitive && (
            <>
              <InsightRow
                label="Rank en la clase"
                value={rank ? `${rank} de ${finals.length}` : '—'}
                to={studentsPath(classId, {
                  partial: selectedPartial,
                  sort: 'final',
                  dir: 'desc',
                })}
              />
              <InsightRow
                label="Percentil final"
                value={percentile === null ? '—' : `${percentile.toFixed(0)}%`}
                to={studentsPath(classId, {
                  partial: selectedPartial,
                  sort: 'final',
                  dir: 'desc',
                })}
              />
              <InsightRow
                label="Cambio entre parciales"
                value={formatDelta(delta)}
                tone={
                  delta === null ? undefined : delta >= 0 ? 'emerald' : 'rose'
                }
              />
            </>
          )}
          {!definitive && (
            <p className="text-[11px] text-slate-500">
              Rank, percentil y cambio entre parciales se muestran al cerrar el
              segundo parcial.
            </p>
          )}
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
          <InsightRow
            label="Entregas faltantes"
            value={String(evaluationStats?.missing ?? 0)}
            tone={evaluationStats?.missing ? 'amber' : undefined}
          />
        </div>
      </CardContent>
    </Card>
  );
}
