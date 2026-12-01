import { StudentComparisonCard } from './StudentComparisonCard';
import { StudentProgressCard } from './StudentProgressCard';
import { StudentSituationCard } from './StudentSituationCard';
import type { StudentPageData } from './useStudentPageData';

export function StudentSummaryTab({ data }: { data: StudentPageData }) {
  return (
    <>
      <StudentSituationCard data={data} projection={data.projection} />
      <StudentComparisonCard data={data} />
      <StudentProgressCard data={data} />
    </>
  );
}
