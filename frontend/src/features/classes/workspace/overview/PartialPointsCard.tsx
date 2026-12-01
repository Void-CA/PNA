import { Target } from 'lucide-react';

import { Card, CardContent } from '@/shared/ui/card';
import { Progress } from '@/shared/ui/progress';
import { fmtScore } from '@/shared/lib/format';

export function PartialPointsCard({
  observedTotal,
  expectedTotal,
}: {
  observedTotal: number;
  expectedTotal: number;
}) {
  const pct = expectedTotal > 0 ? (observedTotal / expectedTotal) * 100 : 0;

  return (
    <Card className="shadow-sm">
      <CardContent className="flex h-full flex-col p-[var(--card-pad)]">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[length:var(--label-size)] font-bold uppercase leading-tight tracking-wider text-slate-500">
            Puntos registrados
          </div>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <Target size={14} />
          </div>
        </div>
        <div className="flex flex-1 flex-col justify-center pt-2">
          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0">
            <span className="numeric text-3xl font-black leading-none text-slate-900 sm:text-4xl">
              {fmtScore(observedTotal)}
            </span>
            <span className="text-sm font-bold text-slate-500">
              / {fmtScore(expectedTotal)} pts
            </span>
          </div>
          <Progress value={pct} className="mt-3 h-2" />
        </div>
      </CardContent>
    </Card>
  );
}
