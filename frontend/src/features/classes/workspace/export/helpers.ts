import { jsPDF } from 'jspdf';

import { safeName } from '@/shared/lib/fileExport';
import { fmtPercent, fmtScore } from '@/shared/lib/format';

import type { AttendanceState } from '@/features/classes/domain/attendance';
import type { CourseAnalysis } from '@/features/classes/domain/course';
import type { PartialAnalysis } from '@/features/classes/domain/gradebook';
import { attendanceSymbol } from '@/features/classes/lib/format';
import {
  academicRiskFromFinal,
  academicRiskFromPercent,
  attendanceRightFromPct,
  worstAttendanceRight,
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
  return attendanceRightFromPct(attendancePctFor(course, ordinal, carnet));
}

export function finalAttendanceRight(
  course: CourseAnalysis,
  carnet: string,
): AttendanceRight {
  return worstAttendanceRight([
    attendancePctFor(course, 1, carnet),
    attendancePctFor(course, 2, carnet),
  ]);
}

export function attendanceDetailFor(
  course: CourseAnalysis,
  carnet: string,
): string {
  const first = attendancePctFor(course, 1, carnet);
  const second = attendancePctFor(course, 2, carnet);
  const parts = [
    first !== null ? `P1 ${fmtPercent(first, 0)}` : null,
    second !== null ? `P2 ${fmtPercent(second, 0)}` : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : 'Sin datos';
}

export function partialAcademicRisk(
  partial: PartialAnalysis | null,
  carnet: string,
): AcademicRisk {
  const student = partial?.students.find((item) => item.carnet === carnet);
  if (!student || student.status === 'InProgress') return 'no_data';
  return academicRiskFromPercent(student.progress_pct);
}

export function phaseAcademicRisk(
  course: CourseAnalysis,
  carnet: string,
  phase: 1 | 2 | 'final',
): AcademicRisk {
  if (phase === 1) return partialAcademicRisk(course.partial1, carnet);
  const student = course.students.find((item) => item.carnet === carnet);
  return academicRiskFromFinal(student?.final_grade);
}

export function countAttendanceRisk(course: CourseAnalysis): number {
  return course.students.filter(
    (student) => finalAttendanceRight(course, student.carnet) === 'lost',
  ).length;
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
