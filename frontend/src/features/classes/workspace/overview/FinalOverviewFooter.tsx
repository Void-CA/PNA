import { Link } from 'react-router-dom';

import { importsPath } from '@/features/classes/lib/paths';

export function FinalOverviewFooter({ classId }: { classId: string }) {
  return (
    <div className="flex justify-end text-xs">
      <Link
        to={importsPath(classId, { partial: 'final' })}
        className="font-semibold text-indigo-600 hover:text-indigo-700"
      >
        Ver datos de origen
      </Link>
    </div>
  );
}
