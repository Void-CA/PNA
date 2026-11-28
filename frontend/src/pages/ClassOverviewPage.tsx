import { ClassOverview } from '../components/views/ClassOverview';
import { useClassData } from './ClassDataContext';

export function ClassOverviewPage() {
  const { course, selectedPartial } = useClassData();
  if (!course) return null;
  return <ClassOverview course={course} partial={selectedPartial} />;
}
