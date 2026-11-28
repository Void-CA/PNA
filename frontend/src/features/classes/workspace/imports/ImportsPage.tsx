import { ImportsPanel } from '@/features/imports/ImportsPanel';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';

export function ImportsPage() {
  const { detail, quickAssignments } = useClassData();
  return <ImportsPanel detail={detail} quickAssignments={quickAssignments} />;
}
