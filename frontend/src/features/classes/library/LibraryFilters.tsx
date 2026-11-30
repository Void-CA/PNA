import { Search } from 'lucide-react';

import { useDensity } from '@/shared/context/DensityContext';
import type { LibraryView } from './useLibraryView';

export function LibraryFilters({
  view,
  isArchived,
}: {
  view: LibraryView;
  isArchived: boolean;
}) {
  const { density } = useDensity();

  return (
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="relative flex-1 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
        <input
          value={view.search}
          onChange={(event) => view.setSearch(event.target.value)}
          placeholder="Buscar asignatura, grupo o periodo..."
          className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
      <select
        value={view.period}
        onChange={(event) => view.setPeriod(event.target.value)}
        className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        <option value="all">Todos los periodos</option>
        {view.periods.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
      {!isArchived && (
        <div className="ml-auto text-xs text-slate-400">
          {density === 'compact'
            ? 'Vista compacta'
            : `${view.classes.length} clase${
                view.classes.length === 1 ? '' : 's'
              }`}
        </div>
      )}
    </div>
  );
}
