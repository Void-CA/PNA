import { jsPDF } from 'jspdf';

import { safeName } from '@/shared/lib/fileExport';
import { fmtScore } from '@/shared/lib/format';

import type { AttendanceState } from '@/features/classes/domain/attendance';
import type { CourseAnalysis } from '@/features/classes/domain/course';
import { attendanceSymbol } from '@/features/classes/lib/format';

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

export function combinedAttendance(course: CourseAnalysis): number | null {
  let present = 0;
  let recorded = 0;
  for (const analysis of [course.attendance1, course.attendance2]) {
    if (!analysis) continue;
    for (const student of analysis.students) {
      present += student.present;
      recorded +=
        student.present + student.absent + student.justified + student.other;
    }
  }
  return recorded > 0 ? (present / recorded) * 100 : null;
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
      `PNA · ${new Date().toLocaleString('es-NI')} · Página ${page} de ${pages}`,
      40,
      doc.internal.pageSize.getHeight() - 20,
    );
  }
}
