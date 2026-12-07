import type { jsPDF } from 'jspdf';

import { COLORS, TONE_COLORS, TONE_SOFT, type RGB, type Tone } from './theme';

export interface BarDatum {
  label: string;
  value: number;
  displayValue?: string;
  color?: RGB;
}

export interface HistogramDatum {
  label: string;
  count: number;
}

export interface SegmentDatum {
  label: string;
  value: number;
  color: RGB;
  displayValue?: string;
}

export interface HorizontalDatum {
  label: string;
  value: number;
  color?: RGB;
}

export interface SessionDatum {
  label: string;
  pct: number | null;
  held: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function fitText(doc: jsPDF, text: string, maxWidth: number): string {
  if (doc.getTextWidth(text) <= maxWidth) return text;
  let result = text;
  while (result.length > 1 && doc.getTextWidth(`${result}…`) > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result}…`;
}

function drawPlotGrid(
  doc: jsPDF,
  plotLeft: number,
  plotRight: number,
  plotTop: number,
  plotBottom: number,
  maxValue: number,
): void {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  doc.setDrawColor(...COLORS.hairline);
  doc.setLineWidth(0.3);

  for (const fraction of [0, 0.5, 1]) {
    const value = maxValue * fraction;
    const y = plotBottom - fraction * (plotBottom - plotTop);
    doc.line(plotLeft, y, plotRight, y);
    doc.setTextColor(...COLORS.faint);
    doc.text(
      Number.isInteger(value) ? String(value) : value.toFixed(1),
      plotLeft - 4,
      y + 2,
      { align: 'right' },
    );
  }
}

/** Barras verticales con línea de referencia horizontal. */
export function drawBarChart(
  doc: jsPDF,
  {
    x,
    y,
    width,
    height,
    data,
    maxValue,
    threshold,
    thresholdLabel,
    showValues = true,
    valueFormatter = (value) => String(Math.round(value)),
    accent = COLORS.accent,
    labelEvery = 1,
    valueEvery = 1,
    valueBackground = false,
  }: {
    x: number;
    y: number;
    width: number;
    height: number;
    data: BarDatum[];
    maxValue?: number;
    threshold?: number;
    thresholdLabel?: string;
    showValues?: boolean;
    valueFormatter?: (value: number) => string;
    accent?: RGB;
    labelEvery?: number;
    valueEvery?: number;
    valueBackground?: boolean;
  },
): number {
  if (data.length === 0) {
    drawEmptyState(doc, x, y, width, height, 'Sin datos para graficar');
    return height;
  }

  const plotLeft = x + 28;
  const plotRight = x + width;
  const plotTop = y + 10;
  const plotBottom = y + height - 18;
  const plotWidth = plotRight - plotLeft;
  const plotHeight = plotBottom - plotTop;
  const resolvedMax =
    maxValue ?? Math.max(1, ...data.map((datum) => datum.value));

  drawPlotGrid(doc, plotLeft, plotRight, plotTop, plotBottom, resolvedMax);

  const gap = Math.min(12, (plotWidth / data.length) * 0.25);
  const barWidth = (plotWidth - gap * (data.length - 1)) / data.length;

  data.forEach((datum, index) => {
    const value = clamp(datum.value, 0, resolvedMax);
    const barHeight = (value / resolvedMax) * plotHeight;
    const barX = plotLeft + index * (barWidth + gap);
    const barY = plotBottom - barHeight;

    doc.setFillColor(...(datum.color ?? accent));
    doc.roundedRect(
      barX,
      barY,
      Math.max(barWidth, 0.5),
      Math.max(barHeight, 0.5),
      2,
      2,
      'F',
    );

    if (showValues && index % Math.max(1, valueEvery) === 0) {
      const label = datum.displayValue ?? valueFormatter(datum.value);
      const labelX = barX + barWidth / 2;
      const labelY = Math.max(barY - 4, plotTop + 4);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.3);
      if (valueBackground) {
        const labelWidth = doc.getTextWidth(label);
        doc.setFillColor(...COLORS.white);
        doc.roundedRect(
          labelX - labelWidth / 2 - 2,
          labelY - 6,
          labelWidth + 4,
          8,
          2,
          2,
          'F',
        );
      }
      doc.setTextColor(...COLORS.body);
      doc.text(label, labelX, labelY, { align: 'center' });
    }

    if (index % Math.max(1, labelEvery) === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.3);
      doc.setTextColor(...COLORS.muted);
      doc.text(datum.label, barX + barWidth / 2, plotBottom + 11, {
        align: 'center',
        maxWidth: barWidth + gap,
      });
    }
  });

  if (threshold !== undefined) {
    const thresholdY = plotBottom - (threshold / resolvedMax) * plotHeight;
    doc.setDrawColor(...COLORS.rose);
    doc.setLineWidth(0.6);
    doc.setLineDashPattern([2, 2], 0);
    doc.line(plotLeft, thresholdY, plotRight, thresholdY);
    doc.setLineDashPattern([], 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(...COLORS.rose);
    doc.text(thresholdLabel ?? String(threshold), plotLeft - 4, thresholdY + 2, {
      align: 'right',
    });
  }

  return height;
}

/** Histograma de bandas con una línea vertical en el umbral de aprobación. */
export function drawHistogram(
  doc: jsPDF,
  {
    x,
    y,
    width,
    height,
    data,
    accent = COLORS.accent,
    thresholdIndex,
    thresholdLabel,
  }: {
    x: number;
    y: number;
    width: number;
    height: number;
    data: HistogramDatum[];
    accent?: RGB;
    thresholdIndex?: number;
    thresholdLabel?: string;
  },
): number {
  if (data.length === 0) {
    drawEmptyState(doc, x, y, width, height, 'Sin nota final todavía');
    return height;
  }

  const plotLeft = x + 24;
  const plotRight = x + width;
  const plotTop = y + 12;
  const plotBottom = y + height - 18;
  const plotWidth = plotRight - plotLeft;
  const plotHeight = plotBottom - plotTop;
  const maxValue = Math.max(1, ...data.map((datum) => datum.count));

  drawPlotGrid(doc, plotLeft, plotRight, plotTop, plotBottom, maxValue);

  const gap = Math.min(10, (plotWidth / data.length) * 0.22);
  const barWidth = (plotWidth - gap * (data.length - 1)) / data.length;

  data.forEach((datum, index) => {
    const barHeight = (datum.count / maxValue) * plotHeight;
    const barX = plotLeft + index * (barWidth + gap);
    const barY = plotBottom - barHeight;

    doc.setFillColor(...accent);
    doc.roundedRect(
      barX,
      barY,
      Math.max(barWidth, 0.5),
      Math.max(barHeight, 0.5),
      2,
      2,
      'F',
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(...COLORS.body);
    doc.text(String(datum.count), barX + barWidth / 2, Math.max(barY - 4, plotTop + 4), {
      align: 'center',
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.3);
    doc.setTextColor(...COLORS.muted);
    doc.text(datum.label, barX + barWidth / 2, plotBottom + 11, {
      align: 'center',
      maxWidth: barWidth + gap,
    });
  });

  if (thresholdIndex !== undefined && thresholdIndex > 0) {
    const boundaryX =
      plotLeft + thresholdIndex * (barWidth + gap) - gap / 2;
    doc.setDrawColor(...COLORS.rose);
    doc.setLineWidth(0.6);
    doc.setLineDashPattern([2, 2], 0);
    doc.line(boundaryX, plotTop, boundaryX, plotBottom);
    doc.setLineDashPattern([], 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(...COLORS.rose);
    doc.text(thresholdLabel ?? '70', boundaryX + 3, plotTop + 4);
  }

  return height;
}

/** Barra segmentada horizontal con leyenda. */
export function drawSegmentedBar(
  doc: jsPDF,
  {
    x,
    y,
    width,
    data,
    height = 12,
    legendColumns = 3,
    showLegend = true,
    emptyLabel = 'Sin datos',
  }: {
    x: number;
    y: number;
    width: number;
    data: SegmentDatum[];
    height?: number;
    legendColumns?: number;
    showLegend?: boolean;
    emptyLabel?: string;
  },
): number {
  const total = data.reduce((sum, item) => sum + item.value, 0);

  if (total === 0) {
    doc.setDrawColor(...COLORS.hairline);
    doc.setLineWidth(0.6);
    doc.setLineDashPattern([3, 3], 0);
    doc.roundedRect(x, y, width, height, height / 2, height / 2, 'S');
    doc.setLineDashPattern([], 0);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...COLORS.muted);
    doc.text(emptyLabel, x + width / 2, y + height / 2 + 2, {
      align: 'center',
    });
    return height;
  }

  doc.setFillColor(...COLORS.surface);
  doc.roundedRect(x, y, width, height, height / 2, height / 2, 'F');

  const positive = data.filter((item) => item.value > 0);
  const gap = positive.length > 1 ? 1.5 : 0;
  const usable = width - gap * Math.max(0, positive.length - 1);
  let cursor = x;

  for (const item of positive) {
    const segmentWidth = (item.value / total) * usable;
    doc.setFillColor(...item.color);
    doc.roundedRect(
      cursor,
      y,
      Math.max(segmentWidth, 0.5),
      height,
      Math.min(3, segmentWidth / 2),
      Math.min(3, segmentWidth / 2),
      'F',
    );
    cursor += segmentWidth + gap;
  }

  if (!showLegend) return height;

  const legendTop = y + height + 10;
  const columnWidth = width / legendColumns;
  const rows = Math.ceil(data.length / legendColumns);

  data.forEach((item, index) => {
    const column = index % legendColumns;
    const row = Math.floor(index / legendColumns);
    const itemX = x + column * columnWidth;
    const itemY = legendTop + row * 11;

    doc.setFillColor(...item.color);
    doc.circle(itemX + 2, itemY - 2, 1.8, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.3);
    doc.setTextColor(...COLORS.body);
    doc.text(
      item.displayValue ?? `${item.label} ${item.value}`,
      itemX + 7,
      itemY,
    );
  });

  return height + 10 + rows * 11;
}

/** Barras horizontales para comparar evaluaciones. */
export function drawHorizontalBars(
  doc: jsPDF,
  {
    x,
    y,
    width,
    data,
    rowHeight = 15,
    labelWidth = 150,
    maxValue = 100,
    reference,
    valueFormatter = (value) => String(Math.round(value)),
    accent = COLORS.accent,
  }: {
    x: number;
    y: number;
    width: number;
    data: HorizontalDatum[];
    rowHeight?: number;
    labelWidth?: number;
    maxValue?: number;
    reference?: number;
    valueFormatter?: (value: number) => string;
    accent?: RGB;
  },
): number {
  if (data.length === 0) {
    drawEmptyState(doc, x, y, width, Math.max(rowHeight, 28), 'Sin evaluaciones');
    return Math.max(rowHeight, 28);
  }

  const plotLeft = x + labelWidth;
  const plotRight = x + width - 42;
  const plotWidth = plotRight - plotLeft;

  data.forEach((datum, index) => {
    const rowY = y + index * rowHeight + rowHeight / 2;
    const value = clamp(datum.value, 0, maxValue);
    const fillWidth = (value / maxValue) * plotWidth;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.4);
    doc.setTextColor(...COLORS.body);
    doc.text(fitText(doc, datum.label, labelWidth - 8), x, rowY + 2);

    doc.setFillColor(...COLORS.surface);
    doc.roundedRect(plotLeft, rowY - 4, plotWidth, 8, 4, 4, 'F');

    if (fillWidth > 0) {
      doc.setFillColor(...(datum.color ?? accent));
      doc.roundedRect(
        plotLeft,
        rowY - 4,
        Math.max(fillWidth, 2),
        8,
        4,
        4,
        'F',
      );
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(...COLORS.body);
    doc.text(valueFormatter(datum.value), x + width, rowY + 2, {
      align: 'right',
    });
  });

  if (reference !== undefined) {
    const referenceX = plotLeft + (reference / maxValue) * plotWidth;
    doc.setDrawColor(...COLORS.rose);
    doc.setLineWidth(0.6);
    doc.setLineDashPattern([2, 2], 0);
    doc.line(referenceX, y - 2, referenceX, y + data.length * rowHeight);
    doc.setLineDashPattern([], 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(...COLORS.rose);
    doc.text(String(reference), referenceX, y - 6, { align: 'center' });
  }

  return data.length * rowHeight;
}

/** Asistencia por sesión, con línea de referencia del mínimo. */
export function drawSessionChart(
  doc: jsPDF,
  {
    x,
    y,
    width,
    height,
    sessions,
    threshold = 80,
  }: {
    x: number;
    y: number;
    width: number;
    height: number;
    sessions: SessionDatum[];
    threshold?: number;
  },
): number {
  if (sessions.length === 0) {
    drawEmptyState(doc, x, y, width, height, 'Sin sesiones registradas');
    return height;
  }

  const labelEvery = Math.max(1, Math.ceil(sessions.length / 8));
  const valueEvery = Math.max(1, Math.ceil(sessions.length / 10));

  return drawBarChart(doc, {
    x,
    y,
    width,
    height,
    data: sessions.map((session) => ({
      label: session.label,
      value: session.pct ?? 0,
      displayValue:
        session.pct === null ? '—' : `${Math.round(session.pct)}%`,
      color: session.held ? COLORS.accent : COLORS.faint,
    })),
    maxValue: 100,
    threshold,
    thresholdLabel: `${threshold}%`,
    showValues: sessions.length <= 12,
    valueFormatter: (value) => `${Math.round(value)}%`,
    labelEvery,
    valueEvery,
  });
}

/** Estado vacío con borde punteado. */
export function drawEmptyState(
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
): void {
  doc.setDrawColor(...COLORS.hairline);
  doc.setLineWidth(0.6);
  doc.setLineDashPattern([3, 3], 0);
  doc.roundedRect(x, y, width, height, 6, 6, 'S');
  doc.setLineDashPattern([], 0);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.3);
  doc.setTextColor(...COLORS.muted);
  doc.text(label, x + width / 2, y + height / 2 + 2, { align: 'center' });
}

/** Chip compacto para estados dentro de tarjetas. */
export function drawChip(
  doc: jsPDF,
  rightX: number,
  y: number,
  label: string,
  tone: Tone,
): void {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6);
  const width = doc.getTextWidth(label) + 10;
  doc.setFillColor(...TONE_SOFT[tone]);
  doc.roundedRect(rightX - width, y, width, 12, 6, 6, 'F');
  doc.setTextColor(...TONE_COLORS[tone]);
  doc.text(label, rightX - width / 2, y + 8, { align: 'center' });
}
