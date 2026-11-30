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
  compact,
  showNeeded,
  finalView,
  onClick,
}: {
  student: StudentRow;
  compact: boolean;
  showNeeded: boolean;
  finalView: boolean;
  onClick: () => void;
}) {
  return (
    <TableRow className="cursor-pointer hover:bg-indigo-50/40" onClick={onClick}>
      <TableCell className="font-mono text-xs text-slate-500">{student.carnet}</TableCell>
      <TableCell className="font-semibold text-slate-800">{student.name}</TableCell>
      {!compact && (
        <>
          <TableCell className="text-center font-mono">{fmtScore(student.np1)}</TableCell>
          <TableCell className="text-center font-mono">{fmtScore(student.np2)}</TableCell>
        </>
      )}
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
          <div
            className={`text-[9px] font-bold uppercase tracking-wide ${
              student.final_grade >= PASSING_SCORE
                ? 'text-emerald-600'
                : 'text-rose-600'
            }`}
          >
            {courseOutcomeLabel(courseOutcomeFromFinal(student.final_grade))}
          </div>
        )}
      </TableCell>
      {showNeeded && (
        <TableCell className="text-center text-xs text-slate-500">
          {student.np1 !== null && student.np2 === null
            ? needsLabel(student.points_needed_in_p2)
            : '—'}
        </TableCell>
      )}
      <TableCell className="text-center">
        <Badge
          variant="outline"
          className={academicRiskClass(student.academicRisk)}
        >
          {academicRiskLabel(student.academicRisk)}
        </Badge>
      </TableCell>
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
    </TableRow>
  );
}
