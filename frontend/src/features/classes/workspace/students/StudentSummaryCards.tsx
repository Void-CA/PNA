import { ShieldCheck } from 'lucide-react';

import { Card, CardContent } from '@/shared/ui/card';
import { partialLabel } from '@/features/classes/lib/format';
import { ATTENDANCE_MIN_PCT } from '@/features/classes/lib/risk';
import { AttendanceRightRow } from './StudentCards';
import type { StudentPageData } from './useStudentPageData';

export function StudentAttendanceRightCard({ data }: { data: StudentPageData }) {
  const { attendance1, attendance2, right1, right2, knownRights } = data;

  return (
    <Card>
      <CardContent className="p-[var(--card-pad)]">
        <div className="flex items-center gap-2 text-[length:var(--label-size)] font-bold uppercase tracking-wider text-slate-500">
          <ShieldCheck size={14} /> Derecho a examen
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Se conserva con {ATTENDANCE_MIN_PCT}% o más en cada parcial.
        </p>
        <div className="mt-3 space-y-2">
          <AttendanceRightRow
            label={partialLabel(1)}
            pct={attendance1?.pct}
            right={right1}
          />
          <AttendanceRightRow
            label={partialLabel(2)}
            pct={attendance2?.pct}
            right={right2}
          />
        </div>
        {knownRights.length === 0 && (
          <p className="mt-3 text-xs text-slate-500">
            Todavía no hay asistencia registrada.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
