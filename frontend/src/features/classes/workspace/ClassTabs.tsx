import { NavLink } from 'react-router-dom';
import {
  BookOpen,
  CalendarDays,
  ChartNoAxesColumn,
  ClipboardList,
  FolderOpen,
  UsersRound,
} from 'lucide-react';

import type { PartialSelection } from '../contracts/selection';

const TABS = [
  { path: '', label: 'Resumen', icon: BookOpen, end: true },
  { path: 'students', label: 'Estudiantes', icon: UsersRound },
  { path: 'evaluations', label: 'Evaluaciones', icon: ClipboardList },
  { path: 'attendance', label: 'Asistencia', icon: CalendarDays },
  { path: 'analysis', label: 'Análisis', icon: ChartNoAxesColumn },
  { path: 'imports', label: 'Importaciones', icon: FolderOpen },
];

const PARTIAL_ONLY_TABS = new Set(['evaluations', 'attendance']);

export function ClassTabs({
  base,
  search,
  selectedPartial,
}: {
  base: string;
  search: string;
  selectedPartial: PartialSelection;
}) {
  const tabs =
    selectedPartial === 'final'
      ? TABS.filter((tab) => !PARTIAL_ONLY_TABS.has(tab.path))
      : TABS;

  return (
    <nav className="mb-5 flex items-center gap-1 overflow-x-auto border-b border-slate-200">
      {tabs.map((tab) => (
        <NavLink
          key={tab.path}
          to={{ pathname: tab.path ? `${base}/${tab.path}` : base, search }}
          end={tab.end}
          className={({ isActive }) =>
            `relative flex h-10 shrink-0 items-center gap-1.5 px-3 text-[13px] font-semibold transition-colors ${
              isActive
                ? 'text-indigo-700'
                : 'text-slate-500 hover:text-slate-800'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <tab.icon size={15} />
              {tab.label}
              {isActive && (
                <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-indigo-600" />
              )}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
