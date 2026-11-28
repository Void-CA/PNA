import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

import { saveCsv, savePdf } from '@/shared/lib/fileExport';
import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';

import type { CourseAnalysis } from '@/features/classes/domain/course';
import {
  classTitle,
  gradeValueText,
  statusLabel,
} from '@/features/classes/lib/format';

import {
  addFooter,
  baseName,
  combinedAttendance,
  csvAttendanceSymbol,
  metadataLine,
  scoreOrEmpty,
} from './helpers';

export async function exportClassCsv(course: CourseAnalysis): Promise<boolean> {
  const rows: unknown[][] = [
    ['Carnet', 'Nombre', 'P1', 'P2', 'Final', 'Asistencia %', 'Estado'],
    ...course.students.map((student) => [
      student.carnet,
      student.name,
      scoreOrEmpty(student.np1),
      scoreOrEmpty(student.np2),
      scoreOrEmpty(student.final_grade),
      student.attendance_pct === null ? '' : fmtNumber(student.attendance_pct, 1),
      statusLabel(student.status),
    ]),
  ];

  return saveCsv(`${baseName(course)}_final.csv`, rows);
}

export async function exportPartialCsv(
  course: CourseAnalysis,
  ordinal: 1 | 2,
): Promise<boolean> {
  const partial = ordinal === 1 ? course.partial1 : course.partial2;
  if (!partial) return false;

  const rows: unknown[][] = [
    [
      'Carnet',
      'Nombre',
      ...partial.evaluations.map((evaluation) => evaluation.name),
      'NP',
      'NP oficial',
      'Estado',
    ],
    ...partial.students.map((student) => [
      student.carnet,
      student.name,
      ...partial.evaluations.map((_, index) => gradeValueText(student.grades[index])),
      fmtScore(student.np),
      scoreOrEmpty(student.official_np),
      statusLabel(student.status),
    ]),
  ];

  return saveCsv(`${baseName(course)}_parcial${ordinal}.csv`, rows);
}

export async function exportAttendanceCsv(
  course: CourseAnalysis,
  ordinal: 1 | 2,
): Promise<boolean> {
  const analysis = ordinal === 1 ? course.attendance1 : course.attendance2;
  if (!analysis) return false;

  const rows: unknown[][] = [
    [
      'Carnet',
      'Nombre',
      ...analysis.sessions.map((session) => session.label),
      '% calculado',
      '% oficial',
    ],
    ...analysis.students.map((student) => [
      student.carnet,
      student.name,
      ...student.states.map(csvAttendanceSymbol),
      student.pct === null ? '' : fmtNumber(student.pct, 1),
      student.official_pct === null ? '' : fmtNumber(student.official_pct, 1),
    ]),
  ];

  return saveCsv(`${baseName(course)}_asistencia_parcial${ordinal}.csv`, rows);
}

export async function exportClassPdf(course: CourseAnalysis): Promise<boolean> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const title = classTitle(course.metadata);

  doc.setFontSize(18);
  doc.text(`Reporte de clase — ${title}`, 40, 42);
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(metadataLine(course), 40, 60);
  doc.setTextColor(30);

  const summary = [
    `Estudiantes: ${course.class.student_count}`,
    `Promedio final: ${fmtNumber(course.class.average_final, 1)}`,
    `Aprobados: ${course.class.approved_count}`,
    `Reprobados: ${course.class.failed_count}`,
    `En curso: ${course.class.in_progress_count}`,
    `Asistencia: ${fmtPercent(combinedAttendance(course), 1)}`,
  ];
  doc.setFontSize(9);
  doc.text(summary.join('   |   '), 40, 78);

  autoTable(doc, {
    startY: 94,
    head: [['Carnet', 'Nombre', 'P1', 'P2', 'Final', 'Asistencia', 'Estado']],
    body: course.students.map((student) => [
      student.carnet,
      student.name,
      scoreOrEmpty(student.np1),
      scoreOrEmpty(student.np2),
      scoreOrEmpty(student.final_grade),
      fmtPercent(student.attendance_pct, 1),
      statusLabel(student.status),
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [79, 70, 229], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 40, right: 40 },
  });

  addFooter(doc);
  return savePdf(`${baseName(course)}_final.pdf`, doc);
}

export async function exportAttendancePdf(
  course: CourseAnalysis,
  ordinal: 1 | 2,
): Promise<boolean> {
  const analysis = ordinal === 1 ? course.attendance1 : course.attendance2;
  if (!analysis) return false;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const title = classTitle(course.metadata);

  doc.setFontSize(18);
  doc.text(`Asistencia ${ordinal} — ${title}`, 40, 42);
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(metadataLine(course), 40, 60);
  doc.setTextColor(30);
  doc.setFontSize(9);
  doc.text(
    [
      `Sesiones: ${analysis.class.session_count}`,
      `Realizadas: ${analysis.class.held_sessions}`,
      `Asistencia general: ${fmtPercent(analysis.class.overall_pct, 1)}`,
      `En riesgo (<75%): ${analysis.class.at_risk_count}`,
    ].join('   |   '),
    40,
    78,
  );

  autoTable(doc, {
    startY: 94,
    head: [['Estudiante', 'Presente', 'Ausente', 'Justificado', 'Sin registrar', '% calculado', '% oficial']],
    body: analysis.students.map((student) => [
      `${student.name}\n${student.carnet}`,
      String(student.present),
      String(student.absent),
      String(student.justified),
      String(student.not_recorded),
      fmtPercent(student.pct, 1),
      fmtPercent(student.official_pct, 1),
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [13, 148, 136], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 40, right: 40 },
  });

  const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 94;
  autoTable(doc, {
    startY: lastY + 20,
    head: [['Sesión', 'Fecha', 'Presentes', 'Ausentes', 'Justificados', 'Sin registrar']],
    body: analysis.sessions.map((session) => [
      session.label,
      session.date ?? '—',
      String(session.present),
      String(session.absent),
      String(session.justified),
      String(session.not_recorded),
    ]),
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: [79, 70, 229], textColor: 255 },
    margin: { left: 40, right: 40 },
  });

  addFooter(doc);
  return savePdf(`${baseName(course)}_asistencia_parcial${ordinal}.pdf`, doc);
}
