import { DELTA_LABELS, type DeltaFilter } from './studentRows';
import { FilterChip } from './StudentsUi';

export function StudentsSummary({
  filteredCount,
  totalCount,
  risks,
  rangeKey,
  rangeChipLabel,
  deltaFilter,
  onClearRange,
  onClearDelta,
}: {
  filteredCount: number;
  totalCount: number;
  risks: {
    attention: number;
    atRisk: number;
    highRisk: number;
    withoutAttendanceRight: number;
  };
  rangeKey: string | null;
  rangeChipLabel: string;
  deltaFilter: DeltaFilter | null;
  onClearRange: () => void;
  onClearDelta: () => void;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span className="font-semibold text-slate-700">
          {filteredCount} de {totalCount}
        </span>
        <span>·</span>
        <span>
          Riesgo académico: {risks.attention} atención, {risks.atRisk} en riesgo,{' '}
          {risks.highRisk} alto
        </span>
        <span>·</span>
        <span>Sin derecho a examen: {risks.withoutAttendanceRight}</span>
      </div>

      {(rangeKey !== null || deltaFilter !== null) && (
        <div className="flex flex-wrap items-center gap-2">
          {rangeKey !== null && (
            <FilterChip label={rangeChipLabel} onClear={onClearRange} />
          )}
          {deltaFilter !== null && (
            <FilterChip label={DELTA_LABELS[deltaFilter]} onClear={onClearDelta} />
          )}
        </div>
      )}
    </>
  );
}
