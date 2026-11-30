import { ClassOverview } from '@/features/classes/workspace/overview/ClassOverview';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';

export function ClassOverviewPage() {
  const { classId, course, selectedPartial } = useClassData();
  if (!course) return null;
  return (
    <ClassOverview
      classId={classId}
      course={course}
      partial={selectedPartial}
    />
  );
}
