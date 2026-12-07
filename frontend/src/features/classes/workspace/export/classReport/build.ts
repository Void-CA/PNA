import { jsPDF } from 'jspdf';

import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';

import type {
  ClassAnalytics,
  ClassProjection,
} from '@/features/classes/contracts/analytics';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import { partialLabel } from '@/features/classes/lib/format';
import {
  ATTENDANCE_MIN_PCT,
  PASSING_SCORE,
} from '@/features/classes/lib/risk';

import {
  drawBarChart,
  drawChip,
  drawEmptyState,
  drawHistogram,
  drawHorizontalBars,
  drawSegmentedBar,
  drawSessionChart,
} from '../pdf/charts';
import { drawLogo } from '../pdf/logo';
import { ReportDoc } from '../pdf/layout';
import { COLORS, TONE_COLORS } from '../pdf/theme';
import {
  buildExecutiveReportData,
  type AttendanceReportData,
  type ExecutiveReportData,
  type PartialSummary,
} from './data';

export function buildClassReport(
  course: CourseAnalysis,
  projection: ClassProjection | null,
  analytics: ClassAnalytics | null,
  logoDataUrl: string | null,
): jsPDF {
  const data = buildExecutiveReportData(course, projection, analytics);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  doc.setProperties({
    title: `Informe ejecutivo — ${data.title}`,
    subject: 'Informe ejecutivo de clase',
    author: 'PNA',
    creator: 'PNA',
  });

  const report = new ReportDoc(doc, {
    title: data.title,
    generatedAt: data.generatedAt,
  });

  report.setSection('Panorama del curso');
  renderPage1(report, data, logoDataUrl);

  report.setSection('Parciales y evaluaciones');
  report.newPage();
  renderPage2(report, data);

  report.setSection('Asistencia y atención');
  report.newPage();
  renderPage3(report, data);

  report.drawFooter();
  return doc;
}

function renderPage1(
  report: ReportDoc,
  data: ExecutiveReportData,
  logoDataUrl: string | null,
): void {
  const doc = report.doc;
  const left = report.left;
  const width = report.contentWidth;
  const top = report.margins.top;

  drawLogo(doc, left, top - 4, 30, logoDataUrl);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.accent);
  doc.text('PNA', left + 38, top + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...COLORS.muted);
  doc.text('Informe ejecutivo de clase', left + 38, top + 16);
  doc.text(`Generado el ${data.generatedAt}`, left + width, top + 6, {
    align: 'right',
  });

  doc.setDrawColor(...COLORS.hairline);
  doc.setLineWidth(0.5);
  doc.line(left, top + 28, left + width, top + 28);

  doc.setFont('helvetica', 'bold');
  let titleSize = 22;
  doc.setFontSize(titleSize);
  while (titleSize > 14 && doc.getTextWidth(data.title) > width) {
    titleSize -= 1;
    doc.setFontSize(titleSize);
  }
  doc.setTextColor(...COLORS.ink);
  doc.text(data.title, left, top + 56);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.muted);
  doc.text(data.metadataLine, left, top + 72);

  if (data.programBreakdown.length > 0) {
    doc.setFontSize(6.8);
    doc.setTextColor(...COLORS.muted);
    doc.text(
      `Composición del grupo: ${data.programBreakdown
        .map((program) => `${program.label} ${program.count}`)
        .join(' · ')}`,
      left,
      top + 84,
    );
  }

  report.y = top + (data.programBreakdown.length > 0 ? 96 : 88);

  if (data.caveats.provisional) {
    report.callout({
      tone: 'amber',
      title: 'Resultados provisionales',
      lines: [
        data.caveats.missingPartial
          ? `Falta el ${partialLabel(
              data.caveats.missingPartial,
            ).toLowerCase()}. La nota final se calcula cuando ambos parciales tienen notas.`
          : 'La nota final se calcula mientras algún parcial sigue abierto. Se declara definitiva cuando ambos exámenes tienen notas registradas.',
      ],
    });
  }

  report.overline('01 · Panorama del curso');
  report.kpiGrid(data.kpis, 4, 56);

  report.callout({
    tone: 'accent',
    title: 'Lectura rápida',
    lines: data.narrative,
  });

  const rowHeight = 170;
  report.ensureSpace(rowHeight + 10);
  const rowY = report.y;
  const chartWidth = width * 0.58;
  const tableWidth = width - chartWidth - 12;

  const chartTop = report.card(left, rowY, chartWidth, rowHeight, {
    title: 'Distribución de la nota final',
    subtitle:
      data.bandTotal > 0
        ? `${data.bandTotal} estudiantes con nota final · rangos de 0 a 100`
        : 'Sin nota final todavía',
    accent: COLORS.accent,
  });
  const chartHeight = rowY + rowHeight - chartTop - 10;

  if (data.bandTotal > 0) {
    drawHistogram(doc, {
      x: left + 10,
      y: chartTop,
      width: chartWidth - 20,
      height: chartHeight,
      data: data.bands.map((band) => ({
        label: band.label,
        count: band.count,
      })),
      accent: COLORS.accent,
      thresholdIndex: 3,
      thresholdLabel: '70',
    });
  } else {
    drawEmptyState(
      doc,
      left + 10,
      chartTop,
      chartWidth - 20,
      chartHeight,
      'Sin nota final todavía',
    );
  }

  const tableX = left + chartWidth + 12;
  const tableTop = report.card(tableX, rowY, tableWidth, rowHeight, {
    title: 'Bandas de nota',
    subtitle: 'Estudiantes y porcentaje',
    accent: COLORS.accent,
  });
  drawBandTable(
    doc,
    tableX + 10,
    tableTop,
    tableWidth - 20,
    data.bands,
    data.bandTotal,
  );

  report.y = rowY + rowHeight + 12;

  const secondRowHeight = 100;
  report.ensureSpace(secondRowHeight + 10);
  const secondY = report.y;
  const half = (width - 12) / 2;

  const outcomeTop = report.card(left, secondY, half, secondRowHeight, {
    title: 'Resultado del curso',
    subtitle:
      data.outcomeTotal > 0
        ? `${data.outcomeTotal} estudiantes`
        : 'Sin nota final',
    accent: COLORS.emerald,
  });
  drawSegmentedBar(doc, {
    x: left + 12,
    y: outcomeTop,
    width: half - 24,
    data: data.outcome,
    legendColumns: 3,
    height: 12,
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.3);
  doc.setTextColor(...COLORS.faint);
  doc.text(
    'Aprobación con 70 o más.',
    left + 12,
    secondY + secondRowHeight - 12,
  );

  const projectionX = left + half + 12;
  if (data.projection.length > 0) {
    const projectionTop = report.card(
      projectionX,
      secondY,
      half,
      secondRowHeight,
      {
        title: 'Proyección del curso',
        subtitle: data.projectionRemaining
          ? `Quedan ${data.projectionRemaining} pts en juego`
          : 'Distribución por estado',
        accent: COLORS.accent,
      },
    );
    drawSegmentedBar(doc, {
      x: projectionX + 12,
      y: projectionTop,
      width: half - 24,
      data: data.projection,
      legendColumns: 3,
      height: 12,
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.3);
    doc.setTextColor(...COLORS.faint);
    doc.text(
      data.projectionAttentionCount > 0
        ? `${data.projectionAttentionCount} estudiantes en situación de atención.`
        : 'Sin estudiantes en situación de atención.',
      projectionX + 12,
      secondY + secondRowHeight - 12,
    );
  } else {
    const projectionTop = report.card(
      projectionX,
      secondY,
      half,
      secondRowHeight,
      {
        title: 'Proyección del curso',
        subtitle: 'Sin datos suficientes',
        accent: COLORS.slate,
      },
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...COLORS.muted);
    doc.text(
      'La proyección se calcula cuando hay notas de parcial suficientes.',
      projectionX + 12,
      projectionTop + 8,
    );
  }

  report.y = secondY + secondRowHeight + 12;
  report.note(
    'La nota final oficial del archivo prevalece; si no existe, se usa la calculada. La proyección no es una predicción.',
  );
}

function renderPage2(report: ReportDoc, data: ExecutiveReportData): void {
  const doc = report.doc;
  const left = report.left;
  const width = report.contentWidth;

  report.sectionHeader({
    overline: '02 · Parciales y evaluaciones',
    title: 'Rendimiento y evaluaciones',
    description:
      'Promedios por parcial, evaluaciones aplicadas y cambio entre parciales.',
  });

  const partialHeight = 88;
  const half = (width - 12) / 2;
  const partialY = report.y;
  renderPartialCard(
    report,
    left,
    partialY,
    half,
    partialHeight,
    data.partials[0],
  );
  renderPartialCard(
    report,
    left + half + 12,
    partialY,
    half,
    partialHeight,
    data.partials[1],
  );
  report.y = partialY + partialHeight + 12;

  const comparisonHeight = 112;
  report.ensureSpace(comparisonHeight + 10);
  const comparisonY = report.y;
  const comparisonTop = report.card(
    left,
    comparisonY,
    width,
    comparisonHeight,
    {
      title: 'Promedio por parcial',
      subtitle: 'Puntos NP promedio · referencia de aprobación en 70',
      accent: COLORS.accent,
    },
  );
  drawBarChart(doc, {
    x: left + 12,
    y: comparisonTop,
    width: width - 24,
    height: comparisonY + comparisonHeight - comparisonTop - 8,
    data: [
      {
        label: 'P1',
        value: data.partials[0].average ?? 0,
        displayValue:
          data.partials[0].average === null
            ? '—'
            : fmtNumber(data.partials[0].average, 1),
      },
      {
        label: 'P2',
        value: data.partials[1].average ?? 0,
        displayValue:
          data.partials[1].average === null
            ? '—'
            : fmtNumber(data.partials[1].average, 1),
      },
      {
        label: 'Final',
        value: data.averageFinal ?? 0,
        displayValue:
          data.averageFinal === null
            ? '—'
            : fmtNumber(data.averageFinal, 1),
      },
    ],
    maxValue: 100,
    threshold: PASSING_SCORE,
    thresholdLabel: String(PASSING_SCORE),
    showValues: true,
    valueFormatter: (value) => fmtNumber(value, 1),
    accent: COLORS.accent,
    valueBackground: true,
  });
  report.y = comparisonY + comparisonHeight + 12;

  const chartRows = data.evaluationChart.length;
  const evaluationChartHeight = Math.max(90, 42 + chartRows * 14);
  report.ensureSpace(evaluationChartHeight + 10);
  const evaluationChartY = report.y;
  const evaluationChartTop = report.card(
    left,
    evaluationChartY,
    width,
    evaluationChartHeight,
    {
      title: 'Promedio por evaluación',
      subtitle:
        'Porcentaje del máximo · ordenado de menor a mayor · referencia 70',
      accent: COLORS.accent,
    },
  );

  if (chartRows > 0) {
    drawHorizontalBars(doc, {
      x: left + 12,
      y: evaluationChartTop + 2,
      width: width - 24,
      data: data.evaluationChart.map((row) => ({
        label: `${row.ordinal === 1 ? 'P1' : 'P2'} · ${row.name}${
          row.maxConfidence === 'inferred' ? ' *' : ''
        }`,
        value: row.meanPct ?? 0,
      })),
      rowHeight: 14,
      labelWidth: 170,
      reference: PASSING_SCORE,
      valueFormatter: (value) => fmtPercent(value, 1),
    });
  } else {
    drawEmptyState(
      doc,
      left + 12,
      evaluationChartTop,
      width - 24,
      evaluationChartHeight - (evaluationChartTop - evaluationChartY) - 10,
      'Sin evaluaciones con promedio y máximo conocido',
    );
  }
  report.y = evaluationChartY + evaluationChartHeight + 12;

  report.ensureSpace(90);
  report.table({
    head: [
      [
        'Parcial',
        'Evaluación',
        'Tipo',
        'Peso',
        'Máx',
        'Prom. %',
        'Evaluados',
        'Estado',
      ],
    ],
    body: data.evaluationRows.map((row) => [
      row.ordinal === 1 ? 'P1' : 'P2',
      row.name,
      row.kind === 'exam' ? 'Examen' : 'Ordinaria',
      row.weight === null ? '—' : `${fmtNumber(row.weight, 0)} pts`,
      row.maxScore === null
        ? '—'
        : `${fmtScore(row.maxScore)}${
            row.maxConfidence === 'inferred' ? '*' : ''
          }`,
      row.meanPct === null || row.allZero || row.state === 'max_unknown'
        ? '—'
        : fmtPercent(row.meanPct, 1),
      `${row.validCount}/${row.observedCount}`,
      {
        content: row.status,
        styles: {
          textColor: TONE_COLORS[row.tone],
          fontStyle: 'bold' as const,
        },
      },
    ]),
    columnStyles: {
      0: { cellWidth: 42 },
      1: { cellWidth: 165 },
      2: { cellWidth: 50 },
      3: { cellWidth: 38, halign: 'right' },
      4: { cellWidth: 36, halign: 'right' },
      5: { cellWidth: 52, halign: 'right' },
      6: { cellWidth: 50, halign: 'right' },
      7: { cellWidth: 66 },
    },
    styles: { fontSize: 6.8, cellPadding: 2.4 },
  });

  report.note(data.evaluationNotes.join(' '));

  if (data.delta.total > 0) {
    report.kpiGrid(
      [
        {
          label: 'Mejoraron',
          value: String(data.delta.improved),
          hint: 'subieron entre parciales',
          tone: 'emerald',
        },
        {
          label: 'Se mantuvieron',
          value: String(data.delta.same),
          hint: 'sin cambio',
          tone: 'slate',
        },
        {
          label: 'Bajaron',
          value: String(data.delta.dropped),
          hint: 'bajaron entre parciales',
          tone: 'rose',
        },
        {
          label: 'Cambio promedio',
          value:
            data.delta.averageDelta === null
              ? '—'
              : `${data.delta.averageDelta > 0 ? '+' : ''}${fmtNumber(
                  data.delta.averageDelta,
                  1,
                )}`,
          hint: 'puntos entre P1 y P2',
          tone: 'accent',
        },
      ],
      4,
      50,
    );
  } else {
    report.note(
      'No hay estudiantes con notas en ambos parciales para calcular el cambio.',
    );
  }
}

function renderPage3(report: ReportDoc, data: ExecutiveReportData): void {
  const doc = report.doc;
  const left = report.left;
  const width = report.contentWidth;

  report.sectionHeader({
    overline: '03 · Asistencia y atención',
    title: 'Asistencia y prioridad de atención',
    description:
      'Cumplimiento del mínimo de asistencia y estudiantes que requieren seguimiento.',
  });

  report.kpiGrid(data.attendanceKpis, 4, 56);

  const sessionHeight = 128;
  const half = (width - 12) / 2;
  const sessionY = report.y;

  data.attendance.forEach((attendance, index) => {
    const x = left + index * (half + 12);
    if (!attendance) {
      const contentTop = report.card(
        x,
        sessionY,
        half,
        sessionHeight,
        {
          title: index === 0 ? 'Primer parcial' : 'Segundo parcial',
          subtitle: 'Sin asistencia registrada',
          accent: COLORS.slate,
        },
      );
      drawEmptyState(
        doc,
        x + 12,
        contentTop,
        half - 24,
        sessionHeight - (contentTop - sessionY) - 10,
        'Sin asistencia registrada',
      );
      return;
    }

    const contentTop = report.card(x, sessionY, half, sessionHeight, {
      title: `Asistencia · ${attendance.summary.label}`,
      subtitle: `${attendance.summary.held} de ${
        attendance.summary.sessions
      } sesiones · general ${fmtPercent(
        attendance.summary.overallPct,
        0,
      )}`,
      accent: COLORS.emerald,
    });
    drawSessionChart(doc, {
      x: x + 12,
      y: contentTop,
      width: half - 24,
      height: sessionHeight - (contentTop - sessionY) - 10,
      sessions: attendance.sessions,
      threshold: ATTENDANCE_MIN_PCT,
    });
  });

  report.y = sessionY + sessionHeight + 12;

  const attendanceRows = data.attendance
    .filter(
      (attendance): attendance is AttendanceReportData =>
        attendance !== null,
    )
    .map((attendance) => [
      attendance.summary.label,
      String(attendance.summary.sessions),
      String(attendance.summary.held),
      fmtPercent(attendance.summary.overallPct, 0),
      String(attendance.summary.preserved),
      {
        content: String(attendance.summary.lost),
        styles: {
          textColor:
            attendance.summary.lost > 0 ? COLORS.rose : COLORS.emerald,
          fontStyle: 'bold' as const,
        },
      },
      String(attendance.summary.noData),
    ]);

  if (attendanceRows.length > 0) {
    report.table({
      head: [
        [
          'Parcial',
          'Sesiones',
          'Realizadas',
          'Asistencia',
          'Conservan',
          'Sin derecho',
          'Sin datos',
        ],
      ],
      body: attendanceRows,
      columnStyles: {
        0: { cellWidth: 130 },
        1: { cellWidth: 55, halign: 'right' },
        2: { cellWidth: 60, halign: 'right' },
        3: { cellWidth: 70, halign: 'right' },
        4: { cellWidth: 60, halign: 'right' },
        5: { cellWidth: 65, halign: 'right' },
        6: { cellWidth: 59, halign: 'right' },
      },
      styles: { fontSize: 7, cellPadding: 3 },
    });
  } else {
    report.note('Sin asistencia registrada.');
  }

  report.overline('Prioridad de atención');

  if (data.attention.length > 0) {
    report.table({
      head: [['Estudiante', 'Carnet', 'Situación', 'Detalle']],
      body: data.attention.map((row) => [
        row.name,
        row.carnet,
        {
          content: row.reasons.join(' · '),
          styles: {
            textColor: TONE_COLORS[row.tone],
            fontStyle: 'bold' as const,
          },
        },
        row.detail || '—',
      ]),
      columnStyles: {
        0: { cellWidth: 130 },
        1: { cellWidth: 62 },
        2: { cellWidth: 145 },
        3: { cellWidth: 162 },
      },
      styles: { fontSize: 6.8, cellPadding: 2.5 },
    });

    if (data.attentionTotal > data.attention.length) {
      report.note(
        `Mostrando los ${data.attention.length} casos más severos de ${data.attentionTotal}. El detalle completo está disponible en la app.`,
      );
    }
  } else {
    report.callout({
      tone: 'emerald',
      title: 'Sin alertas críticas',
      lines: [
        'No hay estudiantes reprobados, sin derecho a examen ni con proyección riesgosa o imposible.',
      ],
    });
  }

  const methodology = [
    `Nota final = (NP1 + NP2) / 2; aprobación con ${PASSING_SCORE} o más.`,
    `Asistencia = presentes / (presentes + ausentes + justificados); derecho a examen con ${ATTENDANCE_MIN_PCT}% o más por parcial.`,
    'La nota final oficial del archivo prevalece; si no existe, se usa la calculada. La proyección no es una predicción.',
    data.caveats.provisional
      ? 'Resultados provisionales: algún parcial sigue abierto.'
      : 'Resultados definitivos según los archivos importados.',
  ];
  if (data.caveats.inferredMax) {
    methodology.push('* Máximo inferido del mejor puntaje observado.');
  }
  if (data.caveats.finalDiscrepancy) {
    methodology.push(
      'Hay diferencias entre la nota final oficial y la calculada; revisa el detalle en la app.',
    );
  }

  report.callout({
    tone: 'slate',
    title: 'Notas metodológicas',
    lines: methodology,
  });
}

function renderPartialCard(
  report: ReportDoc,
  x: number,
  y: number,
  width: number,
  height: number,
  partial: PartialSummary,
): void {
  const doc = report.doc;
  const contentTop = report.card(x, y, width, height, {
    title: partial.label,
    subtitle: partial.hasData
      ? `${partial.appliedCount} de ${partial.evaluationCount} evaluaciones aplicadas`
      : 'Sin datos importados',
    accent: partial.hasData ? COLORS.accent : COLORS.slate,
  });

  const chipLabel =
    partial.status === 'closed'
      ? 'Cerrado'
      : partial.status === 'open'
        ? 'En curso'
        : 'Sin datos';
  const chipTone =
    partial.status === 'closed'
      ? 'emerald'
      : partial.status === 'open'
        ? 'amber'
        : 'slate';
  drawChip(doc, x + width - 12, y + 10, chipLabel, chipTone);

  if (!partial.hasData) return;

  const metrics = [
    {
      label: 'Promedio NP',
      value: fmtNumber(partial.average, 1),
    },
    {
      label: 'Puntos evaluados',
      value: `${fmtNumber(partial.evaluatedTotal, 0)}/${fmtNumber(
        partial.plannedTotal,
        0,
      )}`,
    },
    {
      label: 'Pendientes',
      value:
        partial.pendingTotal === null
          ? '—'
          : `${fmtNumber(partial.pendingTotal, 0)} pts`,
    },
    {
      label: 'Asistencia',
      value: fmtPercent(partial.attendancePct, 0),
    },
  ];

  const metricWidth = (width - 24) / 2;
  metrics.forEach((metric, index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const metricX = x + 12 + column * metricWidth;
    const metricY = contentTop + 8 + row * 22;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(...COLORS.muted);
    doc.text(metric.label.toUpperCase(), metricX, metricY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...COLORS.ink);
    doc.text(metric.value, metricX, metricY + 11);
  });
}

function drawBandTable(
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  bands: ExecutiveReportData['bands'],
  total: number,
): void {
  if (total === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...COLORS.muted);
    doc.text('Sin nota final todavía', x + width / 2, y + 28, {
      align: 'center',
    });
    return;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.3);
  doc.setTextColor(...COLORS.muted);
  doc.text('BANDA', x, y + 4);
  doc.text('ESTUDIANTES', x + width * 0.62, y + 4, { align: 'right' });
  doc.text('%', x + width, y + 4, { align: 'right' });

  let cursor = y + 16;
  for (const band of bands) {
    doc.setDrawColor(...COLORS.hairline);
    doc.setLineWidth(0.3);
    doc.line(x, cursor - 9, x + width, cursor - 9);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.body);
    doc.text(band.label, x, cursor);
    doc.text(String(band.count), x + width * 0.62, cursor, {
      align: 'right',
    });
    doc.text(fmtPercent(band.pct, 0), x + width, cursor, {
      align: 'right',
    });

    cursor += 14;
  }
}
