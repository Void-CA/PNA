import { Target } from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Card, CardContent } from '@/shared/ui/card';
import { Progress } from '@/shared/ui/progress';
import { fmtNumber } from '@/shared/lib/format';
import type { StudentPageData } from './useStudentPageData';

export function StudentGoalCard({
  data,
  showMargin = false,
}: {
  data: StudentPageData;
  showMargin?: boolean;
}) {
  const { goal, student } = data;

  return (
    <Card>
      <CardContent className="p-[var(--card-pad)]">
        <div className="flex items-center gap-2 text-[length:var(--label-size)] font-bold uppercase tracking-wider text-slate-500">
          <Target size={14} />{' '}
          {student.final_grade !== null && student.final_is_definitive
            ? 'Resultado del curso'
            : 'Proyección al final'}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <span className="text-3xl font-black text-slate-900">{goal.value}</span>
          <Badge variant={goal.badge}>{goal.label}</Badge>
        </div>
        <p className="mt-1 text-xs text-slate-500 leading-relaxed">{goal.hint}</p>
        {showMargin && goal.margin !== null && (
          <div className="mt-3">
            <div className="flex justify-between text-[11px] text-slate-500 mb-1">
              <span>Margen en el segundo parcial</span>
              <span>{fmtNumber(goal.margin, 0)} pts</span>
            </div>
            <Progress value={Math.max(0, Math.min(100, goal.margin))} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
