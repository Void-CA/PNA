import { useEffect, useMemo, useState } from 'react';

import type { AttendanceAnalysis } from '@/features/classes/contracts/attendance';
import type { PartialInfo } from '@/features/classes/contracts/class';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialSelection } from '../../contracts/selection';
import { getAttendanceSheet } from './api';
import { unify, todayIso } from './attendanceStats';
import type { AttendanceSheet } from './contracts';

export function useAttendanceSheet({
  course,
  partial,
  partials,
  editable,
  onChanged,
}: {
  course: CourseAnalysis;
  partial: PartialSelection;
  partials: PartialInfo[];
  editable: boolean;
  onChanged?: () => void;
}) {
  const firstAvailable: 1 | 2 =
    partial === 2
      ? 2
      : partial === 1
        ? 1
        : course.attendance1
          ? 1
          : 2;
  const [viewOrdinal, setViewOrdinal] = useState<1 | 2>(firstAvailable);
  const [sheet, setSheet] = useState<AttendanceSheet | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newDate, setNewDate] = useState(todayIso());

  useEffect(() => {
    if (partial !== 'final') {
      setViewOrdinal(partial);
    }
  }, [partial]);

  const ordinal: 1 | 2 = partial === 'final' ? viewOrdinal : partial;
  const analysis: AttendanceAnalysis | null =
    ordinal === 1 ? course.attendance1 : course.attendance2;
  const partialId = partials.find((item) => item.ordinal === ordinal)?.id ?? null;
  const canEdit = editable && partialId !== null;

  useEffect(() => {
    let cancelled = false;

    if (!canEdit || !partialId) {
      setSheet(null);
      return;
    }

    setLoading(true);
    setSheet(null);
    setError(null);
    getAttendanceSheet(partialId)
      .then((result) => {
        if (!cancelled) setSheet(result);
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(
            caught instanceof Error
              ? caught.message
              : 'No se pudo cargar la hoja de asistencia',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [partialId, canEdit]);

  const unified = useMemo(() => unify(analysis, sheet), [analysis, sheet]);

  const run = async (action: () => Promise<AttendanceSheet>, refresh = true) => {
    if (!partialId) return;
    setSaving(true);
    setError(null);
    try {
      const result = await action();
      setSheet(result);
      setError(null);
      if (refresh) onChanged?.();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };

  return {
    ordinal,
    analysis,
    partialId,
    canEdit,
    viewOrdinal,
    setViewOrdinal,
    sheet,
    loading,
    saving,
    error,
    newDate,
    setNewDate,
    unified,
    run,
  };
}
