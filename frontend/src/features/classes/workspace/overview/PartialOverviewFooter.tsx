import { Link } from 'react-router-dom';

import { importsPath } from '@/features/classes/lib/paths';

export function PartialOverviewFooter({
  classId,
  ordinal,
}: {
  classId: string;
  ordinal: 1 | 2;
}) {
  return (
    <div className="flex justify-end text-xs text-slate-500">
      <Link
        to={importsPath(classId, { partial: ordinal })}
        className="font-semibold text-indigo-600 hover:text-indigo-700"
      >
        Ver datos de origen
      </Link>
    </div>
  );
}
