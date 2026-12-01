import { StudentComparisonCard } from './StudentComparisonCard';
import { StudentSituationCard } from './StudentSituationCard';
import type { StudentPageData } from './useStudentPageData';

export function StudentSummaryTab({ data }: { data: StudentPageData }) {
  return (
    <>
      <StudentSituationCard data={data} projection={data.projection} />
      {data.comparison.hasAnyData && <StudentComparisonCard data={data} />}
    </>
  );
}
