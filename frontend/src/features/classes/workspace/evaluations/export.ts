import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

import { saveCsv, savePdf, safeName } from '@/shared/lib/fileExport';
import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';

import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type {
  DistributionState,
  EvaluationDistribution,
  MaxConfidence,
} from '@/features/classes/lib/evaluationDistribution';
import {
  classTitle,
  partialLabel,
} from '@/features/classes/lib/format';

import { addFooter, baseName, metadataLine } from '../export/helpers';
import { buildRows, type EvaluationRow } from './evaluationData';

function rowStatus(
  row: EvaluationRow,
  maxConfidence: MaxConfidence,
  state: DistributionState,
): string {
  if (row.state === 'withdrawn') return 'Retirado';
  if (row.state === 'absent') return 'No presentado';
  if (row.state === 'label') return 'Etiqueta';
  if (row.state === 'not_recorded') return 'Sin nota';
  if (maxConfidence === 'unknown') return 'Sin máximo';
  if (row.anomaly) return 'Fuera de rango';
  if (row.pct === null) return 'Sin nota';
  if (state === 'all_zero') return 'Sin comparación';
  if (state === 'single_value') return 'Valor único';
  if (state === 'insufficient') return 'Muestra insuficiente';
  return row.aboveAverage ? '≥ promedio' : '< promedio';
}

export async function exportEvaluationCsv(
  course: CourseAnalysis,
  ordinal: 1 | 2,
  evaluationId: string,
  distribution: EvaluationDistribution | null,
): Promise<boolean> {
  const partial = ordinal === 1 ? course.partial1 : course.partial2;
  const evaluation = partial?.evaluations.find((item) => item.id === evaluationId);
  if (
    !partial ||
    !evaluation ||
    !distribution ||
    distribution.role === 'component'
  ) {
    return false;
  }

  const rows = buildRows(partial, evaluation, distribution);
  const maxHeader =
    distribution.maxScore === null
      ? '% del máximo (—)'
      : `% del máximo (${fmtScore(distribution.maxScore)}${
          distribution.maxConfidence === 'inferred' ? ' *' : ''
        })`;
  const body: unknown[][] = [
    ['Carnet', 'Nombre', 'Nota', maxHeader, 'Estado'],
    ...rows.map((row) => [
      row.carnet,
      row.name,
      row.text,
      row.pct === null ? '' : fmtNumber(row.pct, 1),
      rowStatus(row, distribution.maxConfidence, distribution.state),
    ]),
  ];

  return saveCsv(
    `${baseName(course)}_parcial${ordinal}_${safeName(evaluation.name)}.csv`,
    body,
  );
}

export async function exportEvaluationPdf(
  course: CourseAnalysis,
  ordinal: 1 | 2,
  evaluationId: string,
  distribution: EvaluationDistribution | null,
): Promise<boolean> {
  const partial = ordinal === 1 ? course.partial1 : course.partial2;
  const evaluation = partial?.evaluations.find((item) => item.id === evaluationId);
  if (
    !partial ||
    !evaluation ||
    !distribution ||
    distribution.role === 'component'
  ) {
    return false;
  }

  const rows = buildRows(partial, evaluation, distribution);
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

  const dataCoverage =
    distribution.diagnostics.observedCount > 0
      ? (distribution.diagnostics.validCount /
          distribution.diagnostics.observedCount) *
        100
      : null;
  const maxLabel =
    distribution.maxScore === null
      ? '—'
      : `${fmtScore(distribution.maxScore)}${
          distribution.maxConfidence === 'inferred' ? ' *' : ''
        }`;

  autoTable(doc, {
    startY: 78,
    head: [['Indicador', 'Valor']],
    body: [
      ['Promedio (% del máximo)', fmtPercent(distribution.meanPct, 2)],
      ['Mediana (% del máximo)', fmtPercent(distribution.medianPct, 2)],
      ['Desviación (pp)', fmtNumber(distribution.deviationPct, 1)],
      [
        'Notas válidas',
        `${distribution.diagnostics.validCount} de ${distribution.diagnostics.observedCount}`,
      ],
      ['Cobertura de datos', fmtPercent(dataCoverage, 0)],
      ['Máximo posible', maxLabel],
      ['Etiquetas', fmtNumber(distribution.diagnostics.labelCount, 0)],
      ['Retirados (RM)', fmtNumber(distribution.diagnostics.withdrawnCount, 0)],
      ['Sin nota', fmtNumber(distribution.diagnostics.missingCount, 0)],
      ['Fuera de rango', fmtNumber(distribution.diagnostics.anomalyCount, 0)],
    ],
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [79, 70, 229], textColor: 255 },
    margin: { left: 40, right: 40 },
  });

  const y =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 200;

  autoTable(doc, {
    startY: y + 18,
    head: [['Estudiante', 'Nota', '%', 'Estado']],
    body: rows.map((row) => [
      `${row.name}\n${row.carnet}`,
      row.text,
      row.pct === null ? '—' : fmtPercent(row.pct, 1),
      rowStatus(row, distribution.maxConfidence, distribution.state),
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [13, 148, 136], textColor: 255 },
    margin: { left: 40, right: 40 },
  });

  const tableY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? y + 18;
  doc.setFontSize(7);
  doc.setTextColor(120);
  doc.text(
    `${
      distribution.maxConfidence === 'inferred'
        ? '* Máximo inferido del mejor puntaje observado. '
        : ''
    }La cobertura de datos no es cobertura del grupo.`,
    40,
    tableY + 12,
  );

  addFooter(doc);
  return savePdf(
    `${baseName(course)}_parcial${ordinal}_${safeName(evaluation.name)}.pdf`,
    doc,
  );
}
