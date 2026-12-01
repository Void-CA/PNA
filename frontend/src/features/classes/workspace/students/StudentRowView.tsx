import { TableCell, TableRow } from '@/shared/ui/table';
import { fmtPercent, fmtScore } from '@/shared/lib/format';
import {
  academicRiskLabel,
  academicRiskText,
  attendanceRightShortLabel,
  attendanceRightText,
  courseOutcomeFromFinal,
  courseOutcomeLabel,
  PASSING_SCORE,
} from '@/features/classes/lib/risk';
import { fmtProjectionPoints } from '@/features/classes/lib/projection';
import { ProjectionStatusBadge } from '@/features/classes/components/ProjectionStatusBadge';
import type { StudentRow } from './studentRows';

export function StudentRowView({
  student,
  showNp1,
  showNp2,
  showFinal,
  showNeeded,
  showRemainingDenominator,
  showProjection,
  showRisk,
  showAttendance,
  finalView,
  onClick,
}: {
  student: StudentRow;
  showNp1: boolean;
  showNp2: boolean;
  showFinal: boolean;
  showNeeded: boolean;
  showRemainingDenominator: boolean;
  showProjection: boolean;
  showRisk: boolean;
  showAttendance: boolean;
  finalView: boolean;
  onClick: () => void;
}) {
  const need = student.needRemaining;
  const remaining = student.remainingMax;
  const rate = student.requiredRate;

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
      {showRisk && (
        <TableCell className="text-center">
          <span
            title={riskTitle(student)}
            className={`text-xs font-bold ${academicRiskText(student.academicRisk)}`}
          >
            {academicRiskLabel(student.academicRisk)}
          </span>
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

function riskTitle(student: StudentRow): string | undefined {
  if (student.academicRisk === 'no_data') return undefined;
  return student.academicRiskBasis === 'final'
    ? 'Rendimiento calculado con la nota final'
    : 'Rendimiento calculado con los puntos evaluados del parcial';
}
