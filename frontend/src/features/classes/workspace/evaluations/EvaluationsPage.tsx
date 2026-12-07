import { useNavigate } from 'react-router-dom';

import { EvaluationsPanel } from '@/features/classes/workspace/evaluations/EvaluationsPanel';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';

export function EvaluationsPage() {
  const { course, classId, selectedPartial } = useClassData();
  const navigate = useNavigate();
  if (!course) return null;

  const partial = selectedPartial === 2 ? course.partial2 : course.partial1;

  return (
    <EvaluationsPanel
      partial={partial}
      onSelect={(evaluation) =>
        navigate(
          `/classes/${classId}/evaluations/${encodeURIComponent(evaluation.id)}?partial=${selectedPartial}`,
        )
      }
    />
  );
}
