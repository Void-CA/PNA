import { useLocation, useSearchParams } from 'react-router-dom';

export type StudentTab = 'summary' | 'grades' | 'attendance';

export function useStudentTab() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = searchParams.get('tab');
  const tab: StudentTab =
    tabParam === 'grades' || tabParam === 'attendance' ? tabParam : 'summary';

  const setTab = (value: StudentTab) => {
    const next = new URLSearchParams(searchParams);
    if (value === 'summary') next.delete('tab');
    else next.set('tab', value);
    setSearchParams(next, { replace: true });
  };

  return {
    tab,
    setTab,
    query: location.search,
  };
}
