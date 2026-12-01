import { jsPDF } from 'jspdf';

import { safeName } from '@/shared/lib/fileExport';
import { fmtPercent, fmtScore } from '@/shared/lib/format';

import type { AttendanceState } from '@/features/classes/contracts/attendance';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialAnalysis } from '@/features/classes/contracts/gradebook';
import {
  attendanceSymbol,
  partialShortLabel,
} from '@/features/classes/lib/format';
import {
  type AcademicRisk,
  type AttendanceRight,
} from '@/features/classes/lib/risk';

export function scoreOrEmpty(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : fmtScore(value);
}

export function baseName(course: CourseAnalysis): string {
  const metadata = course.metadata;
  return safeName(
    [
      'PNA',
      metadata.course_code ?? metadata.course_name ?? 'clase',
      metadata.group_label ?? '',
      metadata.period ?? '',
    ]
      .filter(Boolean)
      .join('_'),
  );
}

export function attendancePctFor(
  course: CourseAnalysis,
  ordinal: 1 | 2,
  carnet: string,
): number | null {
  const analysis = ordinal === 1 ? course.attendance1 : course.attendance2;
  return (
    analysis?.students.find((student) => student.carnet === carnet)?.pct ?? null
  );
}

export function attendanceRightFor(
  course: CourseAnalysis,
  ordinal: 1 | 2,
  carnet: string,
): AttendanceRight {
  const analysis = ordinal === 1 ? course.attendance1 : course.attendance2;
  return (
    analysis?.students.find((student) => student.carnet === carnet)?.right ??
    'no_data'
  );
}

export function finalAttendanceRight(
  course: CourseAnalysis,
  carnet: string,
): AttendanceRight {
  return (
    course.students.find((student) => student.carnet === carnet)
      ?.attendance_right ?? 'no_data'
  );
}

export function attendanceDetailFor(
  course: CourseAnalysis,
  carnet: string,
): string {
  const first = attendancePctFor(course, 1, carnet);
  const second = attendancePctFor(course, 2, carnet);
  const parts = [
    first !== null ? `${partialShortLabel(1)} ${fmtPercent(first, 0)}` : null,
    second !== null ? `${partialShortLabel(2)} ${fmtPercent(second, 0)}` : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : 'Sin datos';
}

export function partialAcademicRisk(
  partial: PartialAnalysis | null,
  carnet: string,
): AcademicRisk {
  return (
    partial?.students.find((item) => item.carnet === carnet)?.risk ?? 'no_data'
  );
}

export function phaseAcademicRisk(
  course: CourseAnalysis,
  carnet: string,
  phase: 1 | 2 | 'final',
): AcademicRisk {
  const student = course.students.find((item) => item.carnet === carnet);
  if (phase === 1) return partialAcademicRisk(course.partial1, carnet);
  if (phase === 2 && student?.final_grade === null) {
    return partialAcademicRisk(course.partial2, carnet);
  }
  return student?.risk ?? 'no_data';
}

export function countAttendanceRisk(course: CourseAnalysis): number {
  return course.class.attendance_right_lost_count;
}

export function metadataLine(course: CourseAnalysis): string {
  const metadata = course.metadata;
  return [
    metadata.period,
    metadata.course_code,
    metadata.group_label,
    metadata.year_label,
    metadata.program_label,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function csvAttendanceSymbol(state: AttendanceState): string {
  if (typeof state !== 'string') return '?';
  if (state === 'present') return '*';
  if (state === 'absent') return 'x';
  if (state === 'justified') return '?';
  if (state === 'not_recorded') return '';
  return attendanceSymbol(state);
}

export function addFooter(doc: jsPDF) {
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFontSize(7);
    doc.setTextColor(140);
    doc.text(
      `Generado con PNA · ${new Date().toLocaleString('es-NI')} · Página ${page} de ${pages}`,
      40,
      doc.internal.pageSize.getHeight() - 20,
    );
  }
}
