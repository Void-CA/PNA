import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

import { saveCsv, savePdf, safeName } from '@/shared/lib/fileExport';
import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';
import { median, stdDev } from '@/shared/lib/metrics';

import type { CourseAnalysis } from '@/features/classes/contracts/course';
import {
  classTitle,
  gradeValueScore,
  gradeValueText,
  partialLabel,
} from '@/features/classes/lib/format';

import { addFooter, baseName, metadataLine } from '../export/helpers';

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
    `${classTitle(course.metadata)} · ${partialLabel(ordinal)} · ${metadataLine(course)}`,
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
