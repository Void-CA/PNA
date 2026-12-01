import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

import { savePdf, safeName } from '@/shared/lib/fileExport';
import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';

import type { StudentProjection } from '@/features/classes/contracts/analytics';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import {
  classTitle,
  gradeValueText,
  partialLabel,
} from '@/features/classes/lib/format';
import {
  projectionLabel,
  projectionNeedShortLabel,
  projectionRateShortLabel,
  projectionRemainingLabel,
} from '@/features/classes/lib/projection';
import {
  academicRiskLabel,
  attendanceRightShortLabel,
  courseOutcomeFromFinal,
  courseOutcomeLabel,
} from '@/features/classes/lib/risk';

import {
  addFooter,
  attendanceDetailFor,
  attendanceRightFor,
  baseName,
  metadataLine,
} from '../export/helpers';

export async function exportStudentPdf(
  course: CourseAnalysis,
  carnet: string,
  projection: StudentProjection | null = null,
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

  const finalLabel =
    student.final_grade === null
      ? '—'
      : student.final_is_definitive
        ? fmtScore(student.final_grade)
        : `${fmtScore(student.final_grade)} (provisional)`;
  const outcomeLabel = student.final_is_definitive
    ? courseOutcomeLabel(courseOutcomeFromFinal(student.final_grade))
    : 'Provisional';
  const riskLabel = `${academicRiskLabel(student.risk)}${
    student.final_is_definitive ? '' : ' (provisional)'
  }`;

  autoTable(doc, {
    startY: 90,
    head: [['Indicador', 'Valor']],
    body: [
      ['Nota final', finalLabel],
      [partialLabel(1), fmtScore(student.np1)],
      [partialLabel(2), fmtScore(student.np2)],
      ['Resultado', outcomeLabel],
      ['Rendimiento final', riskLabel],
      [
        'Proyección del curso',
        projection ? projectionLabel(projection.status) : '—',
      ],
      [
        'Necesita',
        projection ? projectionNeedShortLabel(projection) : '—',
      ],
      [
        'Quedan por definir',
        projection ? projectionRemainingLabel(projection) : '—',
      ],
      [
        'Exigencia sobre lo que queda',
        projection ? projectionRateShortLabel(projection) : '—',
      ],
      ['Asistencia', attendanceDetailFor(course, student.carnet)],
      [
        `Derecho a examen · ${partialLabel(1).toLowerCase()}`,
        attendanceRightShortLabel(attendanceRightFor(course, 1, student.carnet)),
      ],
      [
        `Derecho a examen · ${partialLabel(2).toLowerCase()}`,
        attendanceRightShortLabel(attendanceRightFor(course, 2, student.carnet)),
      ],
      [
        `Puntos necesarios en el ${partialLabel(2).toLowerCase()}`,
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
      head: [[partialLabel(ordinal), 'Nota', 'Máximo', 'Promedio clase']],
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
      partialLabel(ordinal),
      String(record.present),
      String(record.absent),
      String(record.justified),
      fmtPercent(record.pct, 1),
      attendanceRightShortLabel(record.right),
    ]);
  }

  if (attendanceRows.length > 0) {
    autoTable(doc, {
      startY: y + 18,
      head: [['Asistencia', 'Presente', 'Ausente', 'Justificado', '%', 'Derecho']],
      body: attendanceRows,
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [71, 85, 105], textColor: 255 },
      margin: { left: 40, right: 40 },
    });
  }

  addFooter(doc);
  return savePdf(`${baseName(course)}_${safeName(student.carnet)}.pdf`, doc);
}
