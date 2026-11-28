import { ImportsPanel } from '../components/views/ImportsPanel';
import { useClassData } from './ClassDataContext';

export function ImportsPage() {
  const { detail, quickAssignments } = useClassData();
  return <ImportsPanel detail={detail} quickAssignments={quickAssignments} />;
}
