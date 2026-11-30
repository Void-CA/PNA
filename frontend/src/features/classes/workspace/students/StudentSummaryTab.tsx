import type { PartialSelection } from '../../contracts/selection';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { StudentConsistencyCard } from './StudentConsistencyCard';
import { StudentGoalCard } from './StudentGoalCard';
import { StudentInsightsCard } from './StudentInsightsCard';
import { StudentProgressCard } from './StudentProgressCard';
import { StudentScenariosCard } from './StudentScenariosCard';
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
  const { detail } = useClassData();
  const projection =
    detail?.analytics?.projection?.students.find(
      (student) => student.carnet === data.student.carnet,
    ) ?? null;
  const partialAnalytics =
    selectedPartial === 1
      ? detail?.analytics?.partial1
      : detail?.analytics?.partial2;
  const consistency =
    partialAnalytics?.consistency.find(
      (student) => student.carnet === data.student.carnet,
    ) ?? null;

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
          <StudentConsistencyCard consistency={consistency} />
          <StudentScenariosCard projection={projection} />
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
