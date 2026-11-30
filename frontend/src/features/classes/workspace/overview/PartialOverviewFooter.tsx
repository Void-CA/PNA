import { Link } from 'react-router-dom';

import { fmtNumber, fmtScore } from '@/shared/lib/format';
import { partialLabel } from '@/features/classes/lib/format';
import { importsPath } from '@/features/classes/lib/paths';
import type { PartialAnalysis } from '@/features/classes/contracts/gradebook';

export function PartialOverviewFooter({
  classId,
  ordinal,
  analysis,
}: {
  classId: string;
  ordinal: 1 | 2;
  analysis: PartialAnalysis;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
      <span>
        {partialLabel(ordinal)} · máximo evaluado{' '}
        {fmtScore(analysis.class.declared_total)} puntos · promedio de clase{' '}
        {fmtNumber(analysis.class.overall_average, 1)}
      </span>
      <Link
        to={importsPath(classId, { partial: ordinal })}
        className="font-semibold text-indigo-600 hover:text-indigo-700"
      >
        Ver datos de origen
      </Link>
    </div>
  );
}
