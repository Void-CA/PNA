import {
  ClipboardList,
  ListOrdered,
  Percent,
  TrendingUp,
  Users,
} from 'lucide-react';

import { StatCard } from '@/shared/components/StatCard';
import { fmtNumber, fmtPercent } from '@/shared/lib/format';

export function EvaluationKpiGrid({
  average,
  medianValue,
  delivery,
  passRate,
  deviation,
}: {
  average: number | null;
  medianValue: number | null;
  delivery: number | null;
  passRate: number | null;
  deviation: number | null;
}) {
  return (
    <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      <StatCard icon={TrendingUp} label="Promedio" value={fmtNumber(average, 2)} />
      <StatCard
        icon={ListOrdered}
        label="Mediana"
        value={fmtNumber(medianValue, 2)}
        tone="blue"
      />
      <StatCard
        icon={Users}
        label="Entregas"
        value={fmtPercent(delivery, 0)}
        tone="indigo"
      />
      <StatCard
        icon={Percent}
        label="Aprobación ≥60%"
        value={fmtPercent(passRate, 1)}
        tone="emerald"
      />
      <StatCard
        icon={ClipboardList}
        label="Desviación"
        value={fmtNumber(deviation, 2)}
        tone="amber"
      />
    </div>
  );
}
