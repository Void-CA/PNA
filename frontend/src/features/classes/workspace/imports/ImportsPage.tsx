import { ImportsPanel } from '@/features/imports/ImportsPanel';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { PartialStatusCard } from './PartialStatusCard';

export function ImportsPage() {
  const { detail, quickAssignments } = useClassData();
  const partials = detail?.partials ?? [];

  return (
    <div className="space-y-5">
      {partials.length > 0 && (
        <PartialStatusCard
          partials={partials}
          inconsistencies={detail?.inconsistencies ?? []}
        />
      )}
      <ImportsPanel detail={detail} quickAssignments={quickAssignments} />
    </div>
  );
}
