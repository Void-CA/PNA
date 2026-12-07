import { TableCell, TableRow } from '@/shared/ui/table';
import { fmtPercent, fmtScore } from '@/shared/lib/format';
import {
  attendanceRightShortLabel,
  attendanceRightText,
  courseOutcomeFromFinal,
  courseOutcomeLabel,
  PASSING_SCORE,
} from '@/features/classes/lib/risk';
import { fmtProjectionPoints } from '@/features/classes/lib/projection';
import { PerformanceLevelBadge } from '@/features/classes/components/PerformanceLevelBadge';
import { ProjectionStatusBadge } from '@/features/classes/components/ProjectionStatusBadge';
import type { StudentRow } from './studentRows';

export function StudentRowView({
  student,
  showTop,
  showNp1,
  showNp2,
  showLostPoints,
  showPerformance,
  showFinal,
  showNeeded,
  showRemainingDenominator,
  showProjection,
  showAttendance,
  finalView,
  onClick,
}: {
  student: StudentRow;
  showTop: boolean;
  showNp1: boolean;
  showNp2: boolean;
  showLostPoints: boolean;
  showPerformance: boolean;
  showFinal: boolean;
  showNeeded: boolean;
  showRemainingDenominator: boolean;
  showProjection: boolean;
  showAttendance: boolean;
  finalView: boolean;
  onClick: () => void;
}) {
  const need = student.needRemaining;
  const remaining = student.remainingMax;
  const rate = student.requiredRate;
  const lostPct =
    student.lostPoints !== null &&
    student.availablePoints !== null &&
    student.availablePoints > 0
      ? (student.lostPoints / student.availablePoints) * 100
      : null;
  const lostPointsTitle =
    lostPct === null
      ? undefined
      : `${fmtScore(student.lostPoints)}/${fmtScore(
          student.availablePoints,
        )} pts perdidos (${fmtPercent(lostPct, 1)})`;

  return (
    <TableRow
      role="link"
      tabIndex={0}
      aria-label={`Abrir ficha de ${student.name}`}
      onClick={onClick}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onClick();
        }
      }}
      className="cursor-pointer hover:bg-indigo-50/40 focus-visible:bg-indigo-50/60 focus-visible:outline-none"
    >
      <TableCell className="font-mono text-xs text-slate-500">{student.carnet}</TableCell>
      <TableCell className="font-semibold text-slate-800">{student.name}</TableCell>
      {showNp1 && (
        <TableCell className="text-center font-mono">{fmtScore(student.np1)}</TableCell>
      )}
      {showNp2 && (
        <TableCell className="text-center font-mono">{fmtScore(student.np2)}</TableCell>
      )}
      {showLostPoints && (
        <TableCell className="text-center font-mono" title={lostPointsTitle}>
          {student.lostPoints === null ? (
            <span className="text-xs text-slate-300">—</span>
          ) : (
            fmtScore(student.lostPoints)
          )}
        </TableCell>
      )}
      {showPerformance && (
        <TableCell className="text-center">
          <PerformanceLevelBadge
            level={student.performanceLevel ?? 'no_data'}
            title={lostPointsTitle}
          />
        </TableCell>
      )}
      {showTop && (
        <TableCell className="text-center">
          {student.top === null ? (
            <span className="text-xs text-slate-300">—</span>
          ) : (
            <span
              className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700"
              title="Misma nota = mismo Top"
            >
              Top {student.top}
            </span>
          )}
        </TableCell>
      )}
      {showFinal && (
        <TableCell className="text-center">
          <span
            className={`font-black ${
              student.final_grade === null
                ? 'text-slate-300'
                : student.final_grade >= PASSING_SCORE
                  ? 'text-emerald-700'
                  : 'text-rose-700'
            }`}
          >
            {fmtScore(student.final_grade)}
          </span>
          {student.final_grade !== null && (
            <>
              <div
                className={`text-[10px] font-bold uppercase tracking-wide ${
                  student.final_grade >= PASSING_SCORE
                    ? 'text-emerald-700'
                    : 'text-rose-700'
                }`}
              >
                {courseOutcomeLabel(courseOutcomeFromFinal(student.final_grade))}
              </div>
              <div
                className="text-[10px] text-slate-400"
                title={
                  student.final_discrepancy === null
                    ? undefined
                    : `Calculada: ${fmtScore(student.computed_final)} · diferencia ${fmtScore(student.final_discrepancy)}`
                }
              >
                {student.final_source === 'official' ? 'Oficial' : 'Calculada'}
              </div>
            </>
          )}
        </TableCell>
      )}
      {showNeeded && (
        <TableCell
          className="text-center text-xs text-slate-600"
          title={
            need === null
              ? undefined
              : need <= 0
                ? 'Ya alcanzó el mínimo para aprobar'
                : remaining === null
                  ? `Necesita ${fmtProjectionPoints(
                      need,
                    )} puntos; no se conocen los puntos restantes`
                  : need > remaining
                    ? `No alcanza: necesita ${fmtProjectionPoints(
                        need,
                      )} y quedan ${fmtProjectionPoints(remaining)}`
                    : `Necesita ${fmtProjectionPoints(
                        need,
                      )} de ${fmtProjectionPoints(remaining)} puntos restantes`
          }
        >
          {need === null ? (
            '—'
          ) : need <= 0 ? (
            'Asegurado'
          ) : remaining !== null && need > remaining ? (
            'No alcanza'
          ) : (
            <>
              <div className="font-mono font-bold">
                {fmtProjectionPoints(need)}
              </div>
              {rate !== null && (
                <div className="text-[10px] text-slate-400">
                  {fmtPercent(rate * 100, 0)}
                  {showRemainingDenominator && remaining !== null
                    ? ` de ${fmtProjectionPoints(remaining)}`
                    : ' de lo que queda'}
                </div>
              )}
            </>
          )}
        </TableCell>
      )}
      {showProjection && (
        <TableCell className="text-center">
          {student.projectionStatus ? (
            <ProjectionStatusBadge status={student.projectionStatus} />
          ) : (
            <span className="text-xs text-slate-400">—</span>
          )}
        </TableCell>
      )}
      {showAttendance && (
        <TableCell className="text-center">
          <div
            className={`font-mono text-xs font-bold ${
              finalView ? 'text-[11px]' : ''
            }`}
          >
            {student.attendanceLabel}
          </div>
          <div
            className={`mt-1 text-[10px] font-bold uppercase tracking-wide ${attendanceRightText(
              student.attendanceRight,
            )}`}
          >
            {attendanceRightShortLabel(student.attendanceRight)}
          </div>
        </TableCell>
      )}
    </TableRow>
  );
}
