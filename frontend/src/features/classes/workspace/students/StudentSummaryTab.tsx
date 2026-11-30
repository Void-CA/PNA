import type { PartialSelection } from '../../contracts/selection';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { StudentConsistencyCard } from './StudentConsistencyCard';
import { StudentInsightsCard } from './StudentInsightsCard';
import { StudentProgressCard } from './StudentProgressCard';
import { StudentScenariosCard } from './StudentScenariosCard';
import { StudentSituationCard } from './StudentSituationCard';
import { StudentAttendanceRightCard } from './StudentSummaryCards';
import type { StudentPageData } from './useStudentPageData';

export function StudentSummaryTab({
  data,
  classId,
  selectedPartial,
}: {
  data: StudentPageData;
  classId: string;
  selectedPartial: PartialSelection;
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
      {(detail?.inconsistencies ?? []).map((item) => (
        <p
          key={item.code}
          className="rounded-lg border border-amber-100 bg-amber-50/50 px-3 py-2 text-xs text-amber-800"
        >
          {item.message}
        </p>
      ))}
      <StudentSituationCard data={data} projection={projection} />

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <StudentScenariosCard projection={projection} />
          <StudentProgressCard data={data} />
        </div>

        <div className="space-y-4">
          <StudentAttendanceRightCard data={data} />
          <StudentConsistencyCard consistency={consistency} />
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
