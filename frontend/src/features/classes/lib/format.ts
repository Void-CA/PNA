import { fmtScore } from '@/shared/lib/format';

import type { AttendanceState } from '../contracts/attendance';
import type { GradeValue } from '../contracts/gradebook';
import type { ClassMetadata } from '../contracts/metadata';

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
    case 'not_recorded':
      return '—';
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

export function classTitle(
  metadata: Pick<ClassMetadata, 'course_name' | 'course_code'>,
): string {
  return metadata.course_name ?? metadata.course_code ?? 'Clase sin nombre';
}

export function partialLabel(ordinal: number): string {
  switch (ordinal) {
    case 1:
      return 'Primer parcial';
    case 2:
      return 'Segundo parcial';
    default:
      return `Parcial ${ordinal}`;
  }
}

/** Etiqueta compacta para espacios con restricciones (ejes, celdas densas). */
export function partialShortLabel(ordinal: number): string {
  switch (ordinal) {
    case 1:
      return '1.er parcial';
    case 2:
      return '2.º parcial';
    default:
      return `Parcial ${ordinal}`;
  }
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
