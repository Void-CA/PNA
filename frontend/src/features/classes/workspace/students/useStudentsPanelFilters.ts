import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import {
  ATTENDANCE_FILTERS,
  DELTA_FILTERS,
  PROJECTION_FILTERS,
  RANGE_GROUPS,
  RISK_FILTERS,
  SORT_KEYS,
  isOneOf,
  type AttendanceFilter,
  type DeltaFilter,
  type ProjectionFilter,
  type RangeGroup,
  type RiskFilter,
  type SortKey,
  type StudentSort,
} from './studentRows';

export interface StudentsPanelFilters {
  search: string;
  setSearch: (value: string) => void;
  riskFilter: RiskFilter;
  projectionFilter: ProjectionFilter;
  attendanceFilter: AttendanceFilter;
  sort: StudentSort;
  rangeKey: string | null;
  range: RangeGroup | null;
  deltaFilter: DeltaFilter | null;
  updateParams: (updates: Record<string, string | null>) => void;
  resetFilters: () => void;
  handleSort: (key: SortKey) => void;
  hasFilters: boolean;
}

export function useStudentsPanelFilters(
  defaultSortKey: SortKey = 'final',
): StudentsPanelFilters {
  const [search, setSearch] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();

  const riskParam = searchParams.get('risk');
  const riskFilter: RiskFilter = isOneOf(RISK_FILTERS, riskParam)
    ? riskParam
    : 'all';
  const projectionParam = searchParams.get('projection');
  const projectionFilter: ProjectionFilter = isOneOf(
    PROJECTION_FILTERS,
    projectionParam,
  )
    ? projectionParam
    : 'all';
  const attendanceParam = searchParams.get('attendance');
  const attendanceFilter: AttendanceFilter = isOneOf(
    ATTENDANCE_FILTERS,
    attendanceParam,
  )
    ? attendanceParam
    : 'all';
  const sortParam = searchParams.get('sort');
  const sort: StudentSort = {
    key: isOneOf(SORT_KEYS, sortParam) ? sortParam : defaultSortKey,
    direction: searchParams.get('dir') === 'asc' ? 'asc' : 'desc',
  };
  const rangeKeyParam = searchParams.get('range');
  const rangeKey =
    rangeKeyParam && Object.prototype.hasOwnProperty.call(RANGE_GROUPS, rangeKeyParam)
      ? rangeKeyParam
      : null;
  const range = rangeKey ? RANGE_GROUPS[rangeKey] : null;
  const deltaParam = searchParams.get('delta');
  const deltaFilter: DeltaFilter | null = isOneOf(DELTA_FILTERS, deltaParam)
    ? deltaParam
    : null;

  const updateParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === 'all') next.delete(key);
      else next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const resetFilters = () => {
    setSearch('');
    const next = new URLSearchParams(searchParams);
    ['risk', 'projection', 'attendance', 'sort', 'dir', 'range', 'delta'].forEach(
      (key) => next.delete(key),
    );
    setSearchParams(next, { replace: true });
  };

  const handleSort = (key: SortKey) => {
    const direction =
      sort.key === key && sort.direction === 'desc' ? 'asc' : 'desc';
    updateParams({ sort: key, dir: direction });
  };

  const hasFilters =
    search.trim().length > 0 ||
    riskFilter !== 'all' ||
    projectionFilter !== 'all' ||
    attendanceFilter !== 'all' ||
    rangeKey !== null ||
    deltaFilter !== null;

  return {
    search,
    setSearch,
    riskFilter,
    projectionFilter,
    attendanceFilter,
    sort,
    rangeKey,
    range,
    deltaFilter,
    updateParams,
    resetFilters,
    handleSort,
    hasFilters,
  };
}
