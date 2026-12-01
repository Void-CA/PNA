import { Badge } from '@/shared/ui/badge';
import { TableCell, TableRow } from '@/shared/ui/table';
import { fmtScore } from '@/shared/lib/format';
import { needsLabel } from '@/features/classes/lib/format';
import {
  academicRiskClass,
  academicRiskLabel,
  attendanceRightClass,
  attendanceRightShortLabel,
  courseOutcomeFromFinal,
  courseOutcomeLabel,
} from '@/features/classes/lib/risk';
import { PASSING_SCORE } from '@/features/classes/lib/risk';
import type { StudentRow } from './studentRows';

export function StudentRowView({
  student,
  showNp1,
  showNp2,
  showFinal,
  showNeeded,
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
  showRisk: boolean;
  showAttendance: boolean;
  finalView: boolean;
  onClick: () => void;
}) {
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
                : !student.final_is_definitive
                  ? 'text-slate-500'
                  : student.final_grade >= PASSING_SCORE
                    ? 'text-emerald-700'
                    : 'text-rose-700'
            }`}
          >
            {fmtScore(student.final_grade)}
          </span>
          {student.final_grade !== null && (
            <div
              className={`text-[10px] font-bold uppercase tracking-wide ${
                !student.final_is_definitive
                  ? 'text-amber-700'
                  : student.final_grade >= PASSING_SCORE
                    ? 'text-emerald-700'
                    : 'text-rose-700'
              }`}
            >
              {student.final_is_definitive
                ? courseOutcomeLabel(courseOutcomeFromFinal(student.final_grade))
                : 'Provisional'}
            </div>
          )}
        </TableCell>
      )}
      {showNeeded && (
        <TableCell className="text-center text-xs text-slate-500">
          {student.np1 !== null && student.np2 === null
            ? needsLabel(student.points_needed_in_p2)
            : '—'}
        </TableCell>
      )}
      {showRisk && (
        <TableCell className="text-center">
          <Badge
            variant="outline"
            title={riskTitle(student)}
            className={academicRiskClass(student.academicRisk)}
          >
            {academicRiskLabel(student.academicRisk)}
          </Badge>
        </TableCell>
      )}
      {showAttendance && (
        <TableCell className="text-center">
          <div className={`font-mono text-xs font-bold ${finalView ? 'text-[11px]' : ''}`}>
            {student.attendanceLabel}
          </div>
          <Badge
            variant="outline"
            className={`mt-1 ${attendanceRightClass(student.attendanceRight)}`}
          >
            {attendanceRightShortLabel(student.attendanceRight)}
          </Badge>
        </TableCell>
      )}
    </TableRow>
  );
}

function riskTitle(student: StudentRow): string | undefined {
  if (student.academicRisk === 'no_data') return undefined;
  return student.academicRiskBasis === 'final'
    ? 'Riesgo calculado con la nota final'
    : 'Riesgo calculado con el avance del parcial';
}
