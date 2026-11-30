import { useMemo, useState } from 'react';

import { useLibrary } from './useLibrary';
import { activityTime } from './LibrarySections';

export function useLibraryView(scope: 'active' | 'archived') {
  const { classes, loading, error, reload } = useLibrary(scope);
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState('all');

  const periods = useMemo(
    () =>
      Array.from(new Set(classes.map((item) => item.period))).sort((a, b) =>
        b.localeCompare(a, 'es'),
      ),
    [classes],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return classes.filter((item) => {
      const matchesSearch =
        !term ||
        [item.course_name, item.course_code, item.group_label, item.period]
          .join(' ')
          .toLowerCase()
          .includes(term);
      const matchesPeriod = period === 'all' || item.period === period;
      return matchesSearch && matchesPeriod;
    });
  }, [classes, search, period]);

  const hasFilters = search.trim().length > 0 || period !== 'all';
  const recent = useMemo(() => {
    if (scope !== 'active' || hasFilters) return [];
    return [...classes]
      .filter((item) => !item.pinned)
      .sort((a, b) => activityTime(b) - activityTime(a))
      .slice(0, 3);
  }, [classes, hasFilters, scope]);
  const pinned = useMemo(
    () =>
      scope === 'active' && !hasFilters
        ? classes.filter((item) => item.pinned)
        : [],
    [classes, hasFilters, scope],
  );
  const stale = useMemo(() => {
    if (scope !== 'active' || hasFilters) return [];
    const cutoff = Date.now() - 120 * 24 * 60 * 60 * 1000;
    return classes.filter(
      (item) =>
        !item.pinned && activityTime(item) > 0 && activityTime(item) < cutoff,
    );
  }, [classes, hasFilters, scope]);

  const stats = useMemo(() => {
    const students = classes.reduce((sum, item) => sum + item.student_count, 0);
    const finals = classes
      .map((item) => item.average_final)
      .filter((value): value is number => value !== null);
    const attendance = classes
      .map((item) => item.attendance_pct)
      .filter((value): value is number => value !== null);
    return {
      students,
      average: finals.length
        ? finals.reduce((sum, value) => sum + value, 0) / finals.length
        : null,
      attendance: attendance.length
        ? attendance.reduce((sum, value) => sum + value, 0) / attendance.length
        : null,
    };
  }, [classes]);

  return {
    classes,
    loading,
    error,
    reload,
    search,
    setSearch,
    period,
    setPeriod,
    periods,
    filtered,
    hasFilters,
    recent,
    pinned,
    stale,
    stats,
  };
}

export type LibraryView = ReturnType<typeof useLibraryView>;
