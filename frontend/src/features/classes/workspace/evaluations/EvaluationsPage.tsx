import { useNavigate } from 'react-router-dom';

import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { EvaluationsPanel } from '@/features/classes/workspace/evaluations/EvaluationsPanel';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { partialLabel } from '@/features/classes/lib/format';

export function EvaluationsPage() {
  const { course, classId, selectedPartial, setSelectedPartial, detail } =
    useClassData();
  const navigate = useNavigate();
  if (!course) return null;

  if (selectedPartial === 'final') {
    return (
      <Card className="border-dashed">
        <CardContent className="py-14 text-center">
          <h3 className="text-lg font-bold text-slate-800">
            Elige un parcial para ver sus evaluaciones
          </h3>
          <p className="text-sm text-slate-500 mt-1">
            Las evaluaciones pertenecen al primer o al segundo parcial.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button
              onClick={() => setSelectedPartial(1)}
              disabled={!course.partial1}
            >
              {partialLabel(1)}
            </Button>
            <Button
              onClick={() => setSelectedPartial(2)}
              disabled={!course.partial2}
            >
              {partialLabel(2)}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const partial = selectedPartial === 1 ? course.partial1 : course.partial2;
  const analytics =
    selectedPartial === 1
      ? (detail?.analytics?.partial1 ?? null)
      : (detail?.analytics?.partial2 ?? null);

  return (
    <EvaluationsPanel
      partial={partial}
      analytics={analytics}
      onSelect={(evaluation) =>
        navigate(
          `/classes/${classId}/evaluations/${encodeURIComponent(evaluation.id)}?partial=${selectedPartial}`,
        )
      }
    />
  );
}
