import { useLocation, useSearchParams } from 'react-router-dom';

import type { PartialSelection } from '../../contracts/selection';

export type StudentTab = 'summary' | 'partial1' | 'partial2' | 'insights';

const STUDENT_TABS: StudentTab[] = [
  'summary',
  'partial1',
  'partial2',
  'insights',
];

/**
 * Resuelve la pestaña activa respetando enlaces antiguos y el parcial desde el
 * que se abrió la ficha. El parámetro `partial` no se reescribe: sigue siendo
 * el contexto de navegación del listado.
 */
export function resolveStudentTab(
  tabParam: string | null,
  partialParam: string | null,
  selectedPartial: PartialSelection,
): StudentTab {
  const requested = STUDENT_TABS.find((tab) => tab === tabParam);
  if (requested) return requested;

  if (tabParam === 'grades' || tabParam === 'attendance') {
    return partialParam === '2' ||
      (partialParam === null && selectedPartial === 2)
      ? 'partial2'
      : 'partial1';
  }

  if (partialParam === '1') return 'partial1';
  if (partialParam === '2') return 'partial2';
  return 'summary';
}

export function useStudentTab(selectedPartial: PartialSelection) {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const tab = resolveStudentTab(
    searchParams.get('tab'),
    searchParams.get('partial'),
    selectedPartial,
  );

  const setTab = (value: StudentTab) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', value);
    setSearchParams(next, { replace: true });
  };

  return {
    tab,
    setTab,
    query: location.search,
  };
}
