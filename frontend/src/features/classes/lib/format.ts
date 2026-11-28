import { fmtScore } from '@/shared/lib/format';

import type { AttendanceState } from '../domain/attendance';
import type { AcademicStatus, GradeValue } from '../domain/gradebook';
import type { ClassMetadata } from '../domain/metadata';

export function gradeValueScore(value: GradeValue | null | undefined): number | null {
  if (!value) {
    return null;
  }
  switch (value.status) {
    case 'numeric':
      return value.value;
    case 'fraction':
      return value.value.obtained;
    default:
      return null;
  }
}

export function gradeValueMax(value: GradeValue | null | undefined): number | null {
  if (!value) {
    return null;
  }
  return value.status === 'fraction' ? value.value.total : null;
}

export function gradeValueText(value: GradeValue | null | undefined): string {
  if (!value) {
    return '—';
  }
  switch (value.status) {
    case 'numeric':
      return fmtScore(value.value);
    case 'fraction':
      return `${fmtScore(value.value.obtained)}/${fmtScore(value.value.total)}`;
    case 'withdrawn':
      return 'RM';
    case 'absent':
      return 'NP';
    case 'label':
      return value.value;
    default:
      return '—';
  }
}

export function attendanceSymbol(state: AttendanceState): string {
  if (state === 'present') return '✓';
  if (state === 'absent') return '✕';
  if (state === 'justified') return 'J';
  if (state === 'not_recorded') return '';
  return '?';
}

export function statusLabel(status: AcademicStatus): string {
  switch (status) {
    case 'Approved':
      return 'Aprobado';
    case 'Failed':
      return 'Reprobado';
    case 'OnTrack':
      return 'Bueno';
    case 'Warning':
      return 'Advertencia';
    case 'Critical':
      return 'Crítico';
    case 'InProgress':
      return 'En curso';
  }
}

export function statusVariant(
  status: AcademicStatus,
): 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'info' {
  switch (status) {
    case 'Approved':
      return 'success';
    case 'Failed':
      return 'destructive';
    case 'OnTrack':
      return 'info';
    case 'Warning':
      return 'warning';
    case 'Critical':
      return 'destructive';
    case 'InProgress':
      return 'secondary';
  }
}

export function classTitle(
  metadata: Pick<ClassMetadata, 'course_name' | 'course_code'>,
): string {
  return metadata.course_name ?? metadata.course_code ?? 'Clase sin nombre';
}

export function partialLabel(ordinal: number): string {
  return `Parcial ${ordinal}`;
}

export function needsLabel(points: number | null | undefined): string {
  if (points === null || points === undefined) {
    return '—';
  }
  if (points > 100) {
    return 'Imposible';
  }
  return `${fmtScore(points)} pts`;
}
