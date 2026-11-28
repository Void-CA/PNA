import { ClassOverview } from '@/features/classes/workspace/overview/ClassOverview';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';

export function ClassOverviewPage() {
  const { course, selectedPartial } = useClassData();
  if (!course) return null;
  return <ClassOverview course={course} partial={selectedPartial} />;
}
