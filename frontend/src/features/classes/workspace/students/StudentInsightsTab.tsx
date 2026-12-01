import { Card, CardContent } from '@/shared/ui/card';
import { partialLabel } from '@/features/classes/lib/format';
import { StudentConsistencyCard } from './StudentConsistencyCard';
import { StudentInsightFeed } from './StudentInsightFeedList';
import { StudentScenariosCard } from './StudentScenariosCard';
import type { StudentPageData } from './useStudentPageData';

export function StudentInsightsTab({
  data,
  classId,
}: {
  data: StudentPageData;
  classId: string;
}) {
  const hasAnalytics =
    data.partial1.analytics !== null || data.partial2.analytics !== null;

  return (
    <>
      <StudentInsightFeed items={data.insightFeed} classId={classId} />

      {hasAnalytics ? (
        <div className="grid gap-5 xl:grid-cols-2">
          <div className="space-y-5">
            {data.partial1.partial !== null && (
              <StudentConsistencyCard
                consistency={data.partial1.consistency}
                title={`Consistencia · ${partialLabel(1).toLowerCase()}`}
              />
            )}
            {data.partial2.partial !== null && (
              <StudentConsistencyCard
                consistency={data.partial2.consistency}
                title={`Consistencia · ${partialLabel(2).toLowerCase()}`}
              />
            )}
          </div>
          <div className="space-y-5">
            <StudentScenariosCard projection={data.projection} />
          </div>
        </div>
      ) : (
        <Card className="border-dashed">
          <CardContent className="p-[var(--card-pad)]">
            <h3 className="text-sm font-bold text-slate-800">
              Métricas avanzadas no disponibles
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              La consistencia y los escenarios requieren evaluaciones aplicadas
              y la clase guardada. Si estás en la vista rápida, guardá la clase
              para calcularlas.
            </p>
          </CardContent>
        </Card>
      )}
    </>
  );
}
