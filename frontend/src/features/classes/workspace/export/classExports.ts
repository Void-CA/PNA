import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

import { saveCsv, savePdf } from '@/shared/lib/fileExport';
import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';

import type { CourseAnalysis } from '@/features/classes/contracts/course';
import {
  classTitle,
  gradeValueText,
  partialLabel,
} from '@/features/classes/lib/format';
import {
  academicRiskFromFinal,
  academicRiskLabel,
  attendanceRightFromPct,
  attendanceRightShortLabel,
  courseOutcomeFromFinal,
  courseOutcomeLabel,
} from '@/features/classes/lib/risk';

import {
  addFooter,
  attendanceDetailFor,
  attendancePctFor,
  baseName,
  countAttendanceRisk,
  csvAttendanceSymbol,
  finalAttendanceRight,
  metadataLine,
  phaseAcademicRisk,
  scoreOrEmpty,
} from './helpers';

export async function exportClassCsv(course: CourseAnalysis): Promise<boolean> {
  const rows: unknown[][] = [
    [
      'Carnet',
      'Nombre',
      partialLabel(1),
      partialLabel(2),
      course.class.finals_are_definitive ? 'Final' : 'Final provisional',
      'Resultado',
      'Riesgo académico',
      `Asistencia · ${partialLabel(1).toLowerCase()}`,
      `Asistencia · ${partialLabel(2).toLowerCase()}`,
      'Derecho a examen',
    ],
    ...course.students.map((student) => [
      student.carnet,
      student.name,
      scoreOrEmpty(student.np1),
      scoreOrEmpty(student.np2),
      finalScoreOrEmpty(student),
      student.final_is_definitive
        ? courseOutcomeLabel(courseOutcomeFromFinal(student.final_grade))
        : 'Provisional',
      `${academicRiskLabel(academicRiskFromFinal(student.final_grade))}${
        student.final_is_definitive ? '' : ' (provisional)'
      }`,
      fmtPercent(attendancePctFor(course, 1, student.carnet), 1),
      fmtPercent(attendancePctFor(course, 2, student.carnet), 1),
      attendanceRightShortLabel(finalAttendanceRight(course, student.carnet)),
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
      'Riesgo académico',
    ],
    ...partial.students.map((student) => [
      student.carnet,
      student.name,
      ...partial.evaluations.map((_, index) => gradeValueText(student.grades[index])),
      fmtScore(student.np),
      scoreOrEmpty(student.official_np),
      academicRiskLabel(phaseAcademicRisk(course, student.carnet, ordinal)),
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
      'Derecho a examen',
    ],
    ...analysis.students.map((student) => [
      student.carnet,
      student.name,
      ...student.states.map(csvAttendanceSymbol),
      student.pct === null ? '' : fmtNumber(student.pct, 1),
      student.official_pct === null ? '' : fmtNumber(student.official_pct, 1),
      attendanceRightShortLabel(attendanceRightFromPct(student.pct)),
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

  const provisional = course.class.finals_are_definitive ? '' : ' (provisional)';
  const summary = [
    `Estudiantes: ${course.class.student_count}`,
    `Promedio ${
      course.class.finals_are_definitive ? 'final' : 'acumulado'
    }: ${fmtNumber(course.class.average_final, 1)}${provisional}`,
    `Aprobados${provisional}: ${course.class.approved_count}`,
    `Reprobados${provisional}: ${course.class.failed_count}`,
    `En curso: ${course.class.in_progress_count}`,
    `Sin derecho a examen: ${countAttendanceRisk(course)}`,
  ];
  doc.setFontSize(9);
  doc.text(summary.join('   |   '), 40, 78);

  autoTable(doc, {
    startY: 94,
    head: [
      [
        'Carnet',
        'Nombre',
        partialLabel(1),
        partialLabel(2),
        course.class.finals_are_definitive ? 'Final' : 'Final provisional',
        'Resultado',
        'Riesgo académico',
        'Asistencia · primer y segundo parcial',
        'Derecho',
      ],
    ],
    body: course.students.map((student) => [
      student.carnet,
      student.name,
      scoreOrEmpty(student.np1),
      scoreOrEmpty(student.np2),
      finalScoreOrEmpty(student),
      student.final_is_definitive
        ? courseOutcomeLabel(courseOutcomeFromFinal(student.final_grade))
        : 'Provisional',
      `${academicRiskLabel(academicRiskFromFinal(student.final_grade))}${
        student.final_is_definitive ? '' : ' (provisional)'
      }`,
      attendanceDetailFor(course, student.carnet),
      attendanceRightShortLabel(finalAttendanceRight(course, student.carnet)),
    ]),
    styles: { fontSize: 7, cellPadding: 3 },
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
      `Sin derecho (<80%): ${analysis.class.at_risk_count}`,
    ].join('   |   '),
    40,
    78,
  );

  autoTable(doc, {
    startY: 94,
    head: [
      [
        'Estudiante',
        'Presente',
        'Ausente',
        'Justificado',
        'Sin registrar',
        '% calculado',
        '% oficial',
        'Derecho a examen',
      ],
    ],
    body: analysis.students.map((student) => [
      `${student.name}\n${student.carnet}`,
      String(student.present),
      String(student.absent),
      String(student.justified),
      String(student.not_recorded),
      fmtPercent(student.pct, 1),
      fmtPercent(student.official_pct, 1),
      attendanceRightShortLabel(attendanceRightFromPct(student.pct)),
    ]),
    styles: { fontSize: 7, cellPadding: 3 },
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

function finalScoreOrEmpty(student: CourseAnalysis['students'][number]): string {
  if (student.final_grade === null) return '';
  const value = scoreOrEmpty(student.final_grade);
  return student.final_is_definitive ? value : `${value}*`;
}
