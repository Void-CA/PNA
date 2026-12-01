import { fmtProjectionPoints } from '@/features/classes/lib/projection';

import { DELTA_LABELS, type DeltaFilter } from './studentRows';
import { FilterChip } from './StudentsUi';

export function StudentsSummary({
  showNeeded,
  remainingPoints,
  rangeKey,
  rangeChipLabel,
  deltaFilter,
  onClearRange,
  onClearDelta,
}: {
  showNeeded: boolean;
  remainingPoints: number | null;
  rangeKey: string | null;
  rangeChipLabel: string;
  deltaFilter: DeltaFilter | null;
  onClearRange: () => void;
  onClearDelta: () => void;
}) {
  const hasChips = rangeKey !== null || deltaFilter !== null;
  if (!showNeeded && !hasChips) return null;

  return (
    <div className="space-y-2">
      {showNeeded && (
        <div className="text-[11px] text-slate-500">
          Necesita = puntos que faltan para aprobar
          {remainingPoints !== null && remainingPoints > 0 && (
            <> · Quedan {fmtProjectionPoints(remainingPoints)} pts en juego</>
          )}
        </div>
      )}
      {hasChips && (
        <div className="flex flex-wrap items-center gap-2">
          {rangeKey !== null && (
            <FilterChip label={rangeChipLabel} onClear={onClearRange} />
          )}
          {deltaFilter !== null && (
            <FilterChip label={DELTA_LABELS[deltaFilter]} onClear={onClearDelta} />
          )}
        </div>
      )}
    </div>
  );
}
