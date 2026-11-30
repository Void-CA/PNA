import { ShieldCheck, Target } from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Card, CardContent } from '@/shared/ui/card';
import { fmtPercent, fmtScore } from '@/shared/lib/format';
import {
  ATTENDANCE_MIN_PCT,
  academicRiskBorder,
  academicRiskClass,
  academicRiskLabel,
  academicRiskText,
} from '@/features/classes/lib/risk';
import { AttendanceRightRow, RiskPill } from './StudentCards';
import type { StudentPageData } from './useStudentPageData';

export function StudentRiskCard({ data }: { data: StudentPageData }) {
  const {
    student,
    partial1,
    p1Risk,
    finalRisk,
    selectedRisk,
    selectedRiskTitle,
    selectedRiskHint,
  } = data;

  return (
    <Card className={`border-l-4 ${academicRiskBorder(selectedRisk)}`}>
      <CardContent className="p-[var(--card-pad)]">
        <div className="flex items-center gap-2 text-[length:var(--label-size)] font-bold uppercase tracking-wider text-slate-400">
          <Target size={14} /> Riesgo académico · {selectedRiskTitle}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <span className={`text-2xl font-black ${academicRiskText(selectedRisk)}`}>
            {academicRiskLabel(selectedRisk)}
          </span>
          <Badge variant="outline" className={academicRiskClass(selectedRisk)}>
            {academicRiskLabel(selectedRisk)}
          </Badge>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          {selectedRiskHint}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <RiskPill
            label="Parcial 1"
            risk={p1Risk}
            detail={partial1 ? `${fmtPercent(partial1.progress_pct, 0)}` : 'Sin datos'}
          />
          <RiskPill
            label="Final"
            risk={finalRisk}
            detail={
              student.final_grade !== null
                ? fmtScore(student.final_grade)
                : 'Sin datos'
            }
          />
        </div>
      </CardContent>
    </Card>
  );
}

export function StudentAttendanceRightCard({ data }: { data: StudentPageData }) {
  const { attendance1, attendance2, right1, right2, knownRights } = data;

  return (
    <Card>
      <CardContent className="p-[var(--card-pad)]">
        <div className="flex items-center gap-2 text-[length:var(--label-size)] font-bold uppercase tracking-wider text-slate-400">
          <ShieldCheck size={14} /> Derecho a examen
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Se conserva con {ATTENDANCE_MIN_PCT}% o más en cada parcial.
        </p>
        <div className="mt-3 space-y-2">
          <AttendanceRightRow
            label="Parcial 1"
            pct={attendance1?.pct}
            right={right1}
          />
          <AttendanceRightRow
            label="Parcial 2"
            pct={attendance2?.pct}
            right={right2}
          />
        </div>
        {knownRights.length === 0 && (
          <p className="mt-3 text-xs text-slate-400">
            Todavía no hay asistencia registrada.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
