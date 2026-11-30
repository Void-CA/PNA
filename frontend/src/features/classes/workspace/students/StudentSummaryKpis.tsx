import { BookOpen, BookOpenCheck, CalendarCheck, TrendingUp } from 'lucide-react';

import { StatCard } from '@/shared/components/StatCard';
import { fmtScore } from '@/shared/lib/format';
import { partialLabel } from '@/features/classes/lib/format';
import { ATTENDANCE_MIN_PCT } from '@/features/classes/lib/risk';
import type { StudentTab } from './useStudentTab';
import type { StudentPageData } from './useStudentPageData';

export function StudentSummaryKpis({
  data,
  tabLink,
}: {
  data: StudentPageData;
  tabLink: (value: StudentTab) => string;
}) {
  const { student, knownRights, preservedRights, rightsTone } = data;

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCard
        icon={TrendingUp}
        label={student.final_is_definitive ? 'Nota final' : 'Nota final provisional'}
        value={fmtScore(student.final_grade)}
        hint={
          !student.final_is_definitive && student.final_grade !== null
            ? 'faltan parciales por cerrar'
            : undefined
        }
        to={tabLink('grades')}
      />
      <StatCard
        icon={BookOpen}
        label={partialLabel(1)}
        value={fmtScore(student.np1)}
        tone="blue"
        to={tabLink('grades')}
      />
      <StatCard
        icon={BookOpenCheck}
        label={partialLabel(2)}
        value={fmtScore(student.np2)}
        tone="indigo"
        to={tabLink('grades')}
      />
      <StatCard
        icon={CalendarCheck}
        label="Derecho a examen"
        value={
          knownRights.length > 0
            ? `${preservedRights}/${knownRights.length}`
            : '—'
        }
        hint={`parciales con ≥${ATTENDANCE_MIN_PCT}%`}
        tone={rightsTone}
        to={tabLink('attendance')}
      />
    </div>
  );
}
