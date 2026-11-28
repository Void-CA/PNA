import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { save } from '@tauri-apps/plugin-dialog';
import { invoke } from '@tauri-apps/api/core';

import type { AttendanceState, CourseAnalysis } from '../types/domain';
import { median, stdDev } from './metrics';
import {
  attendanceSymbol,
  classTitle,
  fmtNumber,
  fmtPercent,
  fmtScore,
  gradeValueScore,
  gradeValueText,
  statusLabel,
} from './format';

const EXCEL_FILTER = [{ name: 'CSV', extensions: ['csv'] }];
const PDF_FILTER = [{ name: 'PDF', extensions: ['pdf'] }];

async function saveFile(
  defaultPath: string,
  bytes: Uint8Array,
  filters: { name: string; extensions: string[] }[],
): Promise<boolean> {
  const path = await save({ defaultPath, filters });
  if (!path) return false;
  await invoke('save_bytes', { path, bytes: Array.from(bytes) });
  return true;
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

async function saveCsv(defaultPath: string, rows: unknown[][]): Promise<boolean> {
  const content = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  const bytes = new TextEncoder().encode(`\uFEFF${content}`);
  return saveFile(defaultPath, bytes, EXCEL_FILTER);
}

async function savePdf(defaultPath: string, doc: jsPDF): Promise<boolean> {
  const buffer = doc.output('arraybuffer');
  return saveFile(defaultPath, new Uint8Array(buffer), PDF_FILTER);
}

function scoreOrEmpty(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : fmtScore(value);
}

function baseName(course: CourseAnalysis): string {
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

function safeName(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/_+/g, '_');
}

function combinedAttendance(course: CourseAnalysis): number | null {
  let present = 0;
  let recorded = 0;
  for (const analysis of [course.attendance1, course.attendance2]) {
    if (!analysis) continue;
    for (const student of analysis.students) {
      present += student.present;
      recorded += student.present + student.absent + student.justified + student.other;
    }
  }
  return recorded > 0 ? (present / recorded) * 100 : null;
}

function metadataLine(course: CourseAnalysis): string {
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

function addFooter(doc: jsPDF) {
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

function csvAttendanceSymbol(state: AttendanceState): string {
  if (typeof state !== 'string') return '?';
  if (state === 'present') return '*';
  if (state === 'absent') return 'x';
  if (state === 'justified') return '?';
  if (state === 'not_recorded') return '';
  return attendanceSymbol(state);
}

export async function exportStudentPdf(
  course: CourseAnalysis,
  carnet: string,
): Promise<boolean> {
  const student = course.students.find((item) => item.carnet === carnet);
  if (!student) return false;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  doc.setFontSize(17);
  doc.text(`Reporte de estudiante — ${student.name}`, 40, 42);
  doc.setFontSize(9);
  doc.setTextColor(90);
  doc.text(`${student.carnet}${student.program ? ` · ${student.program}` : ''}`, 40, 60);
  doc.text(`${classTitle(course.metadata)} · ${metadataLine(course)}`, 40, 74);
  doc.setTextColor(30);

  autoTable(doc, {
    startY: 90,
    head: [['Indicador', 'Valor']],
    body: [
      ['Nota final', fmtScore(student.final_grade)],
      ['Parcial 1', fmtScore(student.np1)],
      ['Parcial 2', fmtScore(student.np2)],
      ['Asistencia', fmtPercent(student.attendance_pct, 1)],
      ['Estado', statusLabel(student.status)],
      [
        'Puntos necesarios en P2',
        student.points_needed_in_p2 === null
          ? '—'
          : student.points_needed_in_p2 > 100
            ? 'Sin posibilidad'
            : fmtScore(student.points_needed_in_p2),
      ],
    ],
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [79, 70, 229], textColor: 255 },
    margin: { left: 40, right: 40 },
  });

  let y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 200;

  for (const [ordinal, partial] of [
    [1, course.partial1],
    [2, course.partial2],
  ] as const) {
    if (!partial) continue;
    const partialStudent = partial.students.find((item) => item.carnet === carnet);
    if (!partialStudent) continue;

    autoTable(doc, {
      startY: y + 18,
      head: [['Parcial ' + ordinal, 'Nota', 'Máximo', 'Promedio clase']],
      body: partial.evaluations.map((evaluation, index) => [
        evaluation.name,
        gradeValueText(partialStudent.grades[index]),
        fmtScore(evaluation.max_score),
        fmtNumber(evaluation.average, 2),
      ]),
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [13, 148, 136], textColor: 255 },
      margin: { left: 40, right: 40 },
    });
    y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y;
  }

  const attendanceRows: string[][] = [];
  for (const [ordinal, analysis] of [
    [1, course.attendance1],
    [2, course.attendance2],
  ] as const) {
    if (!analysis) continue;
    const record = analysis.students.find((item) => item.carnet === carnet);
    if (!record) continue;
    attendanceRows.push([
      `Parcial ${ordinal}`,
      String(record.present),
      String(record.absent),
      String(record.justified),
      fmtPercent(record.pct, 1),
    ]);
  }

  if (attendanceRows.length > 0) {
    autoTable(doc, {
      startY: y + 18,
      head: [['Asistencia', 'Presente', 'Ausente', 'Justificado', '%']],
      body: attendanceRows,
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [71, 85, 105], textColor: 255 },
      margin: { left: 40, right: 40 },
    });
  }

  addFooter(doc);
  return savePdf(`${baseName(course)}_${safeName(student.carnet)}.pdf`, doc);
}

export async function exportEvaluationCsv(
  course: CourseAnalysis,
  ordinal: 1 | 2,
  evaluationId: string,
): Promise<boolean> {
  const partial = ordinal === 1 ? course.partial1 : course.partial2;
  const evaluation = partial?.evaluations.find((item) => item.id === evaluationId);
  if (!partial || !evaluation) return false;

  const rows: unknown[][] = [
    ['Carnet', 'Nombre', 'Nota', '% del máximo', 'vs promedio'],
    ...partial.students.map((student) => {
      const grade = student.grades[evaluation.position];
      const score = gradeValueScore(grade);
      const max = evaluation.max_score ?? 100;
      const pct = score !== null && max > 0 ? (score / max) * 100 : null;
      return [
        student.carnet,
        student.name,
        gradeValueText(grade),
        pct === null ? '' : fmtNumber(pct, 1),
        pct === null || evaluation.average === null
          ? ''
          : pct >= ((evaluation.average / max) * 100)
            ? '≥ promedio'
            : '< promedio',
      ];
    }),
  ];

  return saveCsv(
    `${baseName(course)}_parcial${ordinal}_${safeName(evaluation.name)}.csv`,
    rows,
  );
}

export async function exportEvaluationPdf(
  course: CourseAnalysis,
  ordinal: 1 | 2,
  evaluationId: string,
): Promise<boolean> {
  const partial = ordinal === 1 ? course.partial1 : course.partial2;
  const evaluation = partial?.evaluations.find((item) => item.id === evaluationId);
  if (!partial || !evaluation) return false;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  doc.setFontSize(17);
  doc.text(`Evaluación — ${evaluation.name}`, 40, 42);
  doc.setFontSize(9);
  doc.setTextColor(90);
  doc.text(
    `${classTitle(course.metadata)} · Parcial ${ordinal} · ${metadataLine(course)}`,
    40,
    60,
  );
  doc.setTextColor(30);

  const rows = partial.students
    .map((student) => {
      const grade = student.grades[evaluation.position];
      const score = gradeValueScore(grade);
      const max = evaluation.max_score ?? 100;
      return {
        student,
        grade,
        score,
        pct: score !== null && max > 0 ? (score / max) * 100 : null,
      };
    })
    .sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1));

  const scores = rows
    .map((row) => row.pct)
    .filter((value): value is number => value !== null);
  const passRate = scores.length
    ? (scores.filter((value) => value >= 60).length / scores.length) * 100
    : null;

  autoTable(doc, {
    startY: 78,
    head: [['Indicador', 'Valor']],
    body: [
      ['Promedio', fmtNumber(evaluation.average, 2)],
      ['Mediana', fmtNumber(median(scores), 2)],
      ['Desviación estándar', fmtNumber(stdDev(scores), 2)],
      ['Máximo posible', fmtScore(evaluation.max_score)],
      ['Entregas', `${evaluation.evaluated_count} de ${partial.students.length}`],
      ['Tasa de aprobación (≥60%)', fmtPercent(passRate, 1)],
    ],
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [79, 70, 229], textColor: 255 },
    margin: { left: 40, right: 40 },
  });

  const y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 200;

  autoTable(doc, {
    startY: y + 18,
    head: [['Estudiante', 'Nota', '%', 'vs promedio']],
    body: rows.map((row) => [
      `${row.student.name}\n${row.student.carnet}`,
      gradeValueText(row.grade),
      row.pct === null ? '—' : fmtPercent(row.pct, 1),
      row.pct === null || evaluation.average === null
        ? '—'
        : row.pct >= ((evaluation.average / (evaluation.max_score ?? 100)) * 100)
          ? '≥ promedio'
          : '< promedio',
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [13, 148, 136], textColor: 255 },
    margin: { left: 40, right: 40 },
  });

  addFooter(doc);
  return savePdf(
    `${baseName(course)}_parcial${ordinal}_${safeName(evaluation.name)}.pdf`,
    doc,
  );
}
