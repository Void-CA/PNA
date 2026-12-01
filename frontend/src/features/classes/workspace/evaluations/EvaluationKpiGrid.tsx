import {
  Activity,
  ListOrdered,
  Percent,
  TrendingUp,
  Users,
} from 'lucide-react';

import { StatCard } from '@/shared/components/StatCard';
import { fmtNumber, fmtPercent } from '@/shared/lib/format';

export function EvaluationKpiGrid({
  meanPct,
  medianPct,
  deviationPct,
  validCount,
  observedCount,
  dataCoverage,
}: {
  meanPct: number | null;
  medianPct: number | null;
  deviationPct: number | null;
  validCount: number;
  observedCount: number;
  dataCoverage: number | null;
}) {
  return (
    <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      <StatCard
        icon={TrendingUp}
        label="Promedio"
        value={fmtPercent(meanPct, 2)}
        hint="% del máximo"
      />
      <StatCard
        icon={ListOrdered}
        label="Mediana"
        value={fmtPercent(medianPct, 2)}
        hint="% del máximo"
        tone="blue"
      />
      <StatCard
        icon={Users}
        label="Notas válidas"
        value={`${validCount}/${observedCount}`}
        hint="normalizables / observadas"
        tone="indigo"
      />
      <StatCard
        icon={Percent}
        label="Cobertura de datos"
        value={fmtPercent(dataCoverage, 0)}
        hint="no es cobertura del grupo"
        tone="slate"
      />
      <StatCard
        icon={Activity}
        label="Desviación"
        value={fmtNumber(deviationPct, 1)}
        hint="puntos porcentuales"
        tone="amber"
      />
    </div>
  );
}
