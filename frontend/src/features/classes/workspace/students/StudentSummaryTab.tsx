import type { PartialSelection } from '../../contracts/selection';
import { StudentGoalCard } from './StudentGoalCard';
import { StudentInsightsCard } from './StudentInsightsCard';
import { StudentProgressCard } from './StudentProgressCard';
import { StudentAttendanceRightCard, StudentRiskCard } from './StudentSummaryCards';
import { StudentSummaryKpis } from './StudentSummaryKpis';
import type { StudentTab } from './useStudentTab';
import type { StudentPageData } from './useStudentPageData';

export function StudentSummaryTab({
  data,
  classId,
  selectedPartial,
  tabLink,
}: {
  data: StudentPageData;
  classId: string;
  selectedPartial: PartialSelection;
  tabLink: (value: StudentTab) => string;
}) {
  return (
    <>
      <StudentSummaryKpis data={data} tabLink={tabLink} />

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <div className="grid gap-4 md:grid-cols-2">
            <StudentRiskCard data={data} />
            <StudentAttendanceRightCard data={data} />
          </div>
          <StudentProgressCard data={data} />
        </div>

        <div className="space-y-4">
          <StudentGoalCard data={data} showMargin />
          <StudentInsightsCard
            data={data}
            classId={classId}
            selectedPartial={selectedPartial}
          />
        </div>
      </div>
    </>
  );
}
