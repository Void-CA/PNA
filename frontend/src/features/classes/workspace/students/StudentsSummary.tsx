import { DELTA_LABELS, type DeltaFilter } from './studentRows';
import { FilterChip } from './StudentsUi';

export function StudentsSummary({
  filteredCount,
  totalCount,
  risks,
  riskLabel,
  statusLabel,
  statusSummary,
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
    noData: number;
    known: number;
    withoutAttendanceRight: number;
    attendanceKnown: number;
    attendanceNoData: number;
  };
  riskLabel: string;
  statusLabel?: string;
  statusSummary?: string;
  rangeKey: string | null;
  rangeChipLabel: string;
  deltaFilter: DeltaFilter | null;
  onClearRange: () => void;
  onClearDelta: () => void;
}) {
  const riskSummary =
    statusSummary ??
    (risks.known === 0
      ? 'sin datos'
      : `${risks.attention} atención, ${risks.atRisk} en riesgo, ${risks.highRisk} alto${
          risks.noData > 0 ? ` · ${risks.noData} sin datos` : ''
        }`);
  const label = statusLabel ?? riskLabel;
  const attendanceSummary =
    risks.attendanceKnown === 0
      ? 'sin datos'
      : `${risks.withoutAttendanceRight} sin derecho${
          risks.attendanceNoData > 0
            ? ` · ${risks.attendanceNoData} sin datos`
            : ''
        }`;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span className="font-semibold text-slate-700">
          {filteredCount} de {totalCount}
        </span>
        <span>·</span>
        <span>
          {label}: {riskSummary}
        </span>
        <span>·</span>
        <span>Sin derecho a examen: {attendanceSummary}</span>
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
