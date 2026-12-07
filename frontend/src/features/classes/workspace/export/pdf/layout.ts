import type { jsPDF } from 'jspdf';
import autoTable, { type RowInput, type Styles } from 'jspdf-autotable';

import {
  COLORS,
  PAGE,
  SPACING,
  TABLE,
  TONE_COLORS,
  TONE_SOFT,
  TYPE,
  type RGB,
  type Tone,
} from './theme';

export type Orientation = 'portrait' | 'landscape';

export interface KpiItem {
  label: string;
  value: string;
  hint?: string;
  tone: Tone;
}

export interface SectionOptions {
  overline: string;
  title: string;
  description?: string;
}

export interface CalloutOptions {
  tone: Tone;
  title?: string;
  lines: string[];
  x?: number;
  y?: number;
  width?: number;
}

export interface TableOptions {
  head: RowInput[];
  body: RowInput[];
  startY?: number;
  styles?: Partial<Styles>;
  headStyles?: Partial<Styles>;
  alternateRowStyles?: Partial<Styles>;
  columnStyles?: { [key: string]: Partial<Styles> };
  margin?: { top?: number; right?: number; bottom?: number; left?: number };
  showHead?: 'everyPage' | 'firstPage' | 'never';
  rowPageBreak?: 'auto' | 'avoid';
}

export class ReportDoc {
  readonly doc: jsPDF;
  readonly title: string;
  readonly generatedAt: string;
  y: number;
  orientation: Orientation = 'portrait';

  private sectionName = '';
  private readonly headerPages = new Set<number>([1]);

  constructor(
    doc: jsPDF,
    options: { title: string; generatedAt: string },
  ) {
    this.doc = doc;
    this.title = options.title;
    this.generatedAt = options.generatedAt;
    this.y = PAGE.portrait.top;
  }

  get pageWidth(): number {
    return this.doc.internal.pageSize.getWidth();
  }

  get pageHeight(): number {
    return this.doc.internal.pageSize.getHeight();
  }

  get margins() {
    return this.orientation === 'portrait'
      ? PAGE.portrait
      : PAGE.landscape;
  }

  get left(): number {
    return this.margins.left;
  }

  get contentWidth(): number {
    return this.pageWidth - this.margins.left - this.margins.right;
  }

  get contentBottom(): number {
    return this.pageHeight - this.margins.bottom;
  }

  setSection(name: string): void {
    this.sectionName = name;
  }

  newPage(orientation: Orientation = this.orientation): void {
    this.doc.addPage('a4', orientation);
    this.orientation = orientation;
    this.y = this.margins.top;
    this.drawRunningHeader();
  }

  ensureSpace(height: number): void {
    if (this.y + height > this.contentBottom) {
      this.newPage();
    }
  }

  private drawRunningHeader(): void {
    const page = this.doc.getCurrentPageInfo().pageNumber;
    if (this.headerPages.has(page)) return;
    this.headerPages.add(page);

    const { left, right } = this.margins;
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(TYPE.micro);
    this.doc.setTextColor(...COLORS.muted);
    this.doc.text(this.title, left, 30);
    if (this.sectionName) {
      this.doc.text(this.sectionName, this.pageWidth - right, 30, {
        align: 'right',
      });
    }
    this.doc.setDrawColor(...COLORS.hairline);
    this.doc.setLineWidth(0.5);
    this.doc.line(left, 38, this.pageWidth - right, 38);
  }

  overline(text: string): void {
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(TYPE.micro);
    this.doc.setTextColor(...COLORS.accent);
    this.doc.text(text.toUpperCase(), this.left, this.y, { charSpace: 1.1 });
    this.y += 14;
  }

  sectionHeader({ overline, title, description }: SectionOptions): void {
    this.ensureSpace(58);

    const x = this.left;
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(TYPE.micro);
    this.doc.setTextColor(...COLORS.accent);
    this.doc.text(overline.toUpperCase(), x, this.y, { charSpace: 1.1 });
    this.y += 13;

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(TYPE.h1);
    this.doc.setTextColor(...COLORS.ink);
    this.doc.text(title, x, this.y);
    this.y += 15;

    if (description) {
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(TYPE.small);
      this.doc.setTextColor(...COLORS.muted);
      const lines = this.doc.splitTextToSize(description, this.contentWidth);
      this.doc.text(lines, x, this.y);
      this.y += lines.length * 9.5;
    }

    this.doc.setDrawColor(...COLORS.accent);
    this.doc.setLineWidth(1.4);
    this.doc.line(x, this.y + 3, x + 38, this.y + 3);
    this.y += 18;
  }

  kpiGrid(items: KpiItem[], columns = 4, height = 58): void {
    if (items.length === 0) return;

    const gap = 8;
    const tileWidth = (this.contentWidth - gap * (columns - 1)) / columns;
    const rows = Math.ceil(items.length / columns);
    this.ensureSpace(rows * (height + gap));

    items.forEach((item, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const x = this.left + column * (tileWidth + gap);
      const y = this.y + row * (height + gap);
      this.kpiTile(x, y, tileWidth, height, item);
    });

    this.y += rows * (height + gap);
  }

  private kpiTile(
    x: number,
    y: number,
    width: number,
    height: number,
    item: KpiItem,
  ): void {
    const doc = this.doc;

    doc.setFillColor(...COLORS.white);
    doc.setDrawColor(...COLORS.hairline);
    doc.setLineWidth(0.5);
    doc.roundedRect(x, y, width, height, 6, 6, 'FD');

    doc.setFillColor(...TONE_COLORS[item.tone]);
    doc.roundedRect(x, y, 3, height, 1.5, 1.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(...COLORS.muted);
    doc.text(item.label.toUpperCase(), x + 11, y + 15);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(TYPE.kpi);
    doc.setTextColor(...COLORS.ink);
    doc.text(item.value, x + 11, y + 35);

    if (item.hint) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.3);
      doc.setTextColor(...COLORS.muted);
      const lines = doc
        .splitTextToSize(item.hint, width - 20)
        .slice(0, 2);
      doc.text(lines, x + 11, y + 46);
    }
  }

  card(
    x: number,
    y: number,
    width: number,
    height: number,
    options: { title?: string; subtitle?: string; accent?: RGB } = {},
  ): number {
    const doc = this.doc;

    doc.setFillColor(...COLORS.white);
    doc.setDrawColor(...COLORS.hairline);
    doc.setLineWidth(0.5);
    doc.roundedRect(x, y, width, height, 7, 7, 'FD');

    if (options.accent) {
      doc.setFillColor(...options.accent);
      doc.roundedRect(x, y, width, 2.2, 1.1, 1.1, 'F');
    }

    let cursor = y + 16;
    if (options.title) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(TYPE.h3);
      doc.setTextColor(...COLORS.ink);
      doc.text(options.title, x + 12, cursor);
      cursor += 11;
    }
    if (options.subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(TYPE.micro);
      doc.setTextColor(...COLORS.muted);
      const lines = doc
        .splitTextToSize(options.subtitle, width - 24)
        .slice(0, 2);
      doc.text(lines, x + 12, cursor);
      cursor += lines.length * 8;
    }

    return cursor;
  }

  callout(options: CalloutOptions): number {
    const x = options.x ?? this.left;
    const width = options.width ?? this.contentWidth;
    const tone = options.tone;
    const doc = this.doc;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(TYPE.small);
    const bodyLines = options.lines.flatMap((line) =>
      doc.splitTextToSize(line, width - 24),
    );
    const height =
      14 + (options.title ? 12 : 0) + bodyLines.length * 9.5 + 8;

    this.ensureSpace(height);
    const y = this.y;

    doc.setFillColor(...TONE_SOFT[tone]);
    doc.setDrawColor(...TONE_SOFT[tone]);
    doc.roundedRect(x, y, width, height, 6, 6, 'F');
    doc.setFillColor(...TONE_COLORS[tone]);
    doc.roundedRect(x, y, 3, height, 1.5, 1.5, 'F');

    let cursor = y + 14;
    if (options.title) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(TYPE.h3);
      doc.setTextColor(...TONE_COLORS[tone]);
      doc.text(options.title, x + 12, cursor);
      cursor += 12;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(TYPE.small);
    doc.setTextColor(...COLORS.body);
    doc.text(bodyLines, x + 12, cursor);

    this.y = y + height + SPACING.md;
    return height;
  }

  table(options: TableOptions): void {
    const startY = options.startY ?? this.y;

    autoTable(this.doc, {
      startY,
      head: options.head,
      body: options.body,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: TABLE.fontSize,
        cellPadding: TABLE.cellPadding,
        lineColor: COLORS.hairline,
        lineWidth: TABLE.lineWidth,
        textColor: COLORS.body,
        overflow: 'linebreak',
        valign: 'middle',
        ...options.styles,
      },
      headStyles: {
        fillColor: COLORS.surface,
        textColor: COLORS.ink,
        fontStyle: 'bold',
        fontSize: TABLE.headFontSize,
        lineColor: COLORS.hairline,
        lineWidth: TABLE.lineWidth,
        ...options.headStyles,
      },
      alternateRowStyles: {
        fillColor: COLORS.surface,
        ...options.alternateRowStyles,
      },
      columnStyles: options.columnStyles,
      margin: {
        top: this.margins.top,
        right: this.margins.right,
        bottom: this.margins.bottom,
        left: this.margins.left,
        ...options.margin,
      },
      showHead: options.showHead ?? 'everyPage',
      rowPageBreak: options.rowPageBreak ?? 'avoid',
      didDrawPage: () => this.drawRunningHeader(),
    });

    const lastY =
      (this.doc as unknown as { lastAutoTable?: { finalY: number } })
        .lastAutoTable?.finalY ?? startY;
    this.y = lastY + SPACING.md;
  }

  note(text: string): void {
    const doc = this.doc;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.3);
    doc.setTextColor(...COLORS.faint);
    const lines = doc.splitTextToSize(text, this.contentWidth);
    this.ensureSpace(lines.length * 8 + 4);
    doc.text(lines, this.left, this.y);
    this.y += lines.length * 8 + 4;
  }

  divider(): void {
    this.doc.setDrawColor(...COLORS.hairline);
    this.doc.setLineWidth(0.4);
    this.doc.line(this.left, this.y, this.left + this.contentWidth, this.y);
    this.y += SPACING.sm;
  }

  drawFooter(): void {
    const pages = this.doc.getNumberOfPages();

    for (let page = 1; page <= pages; page += 1) {
      this.doc.setPage(page);
      const width = this.doc.internal.pageSize.getWidth();
      const height = this.doc.internal.pageSize.getHeight();
      const margin =
        width > height ? PAGE.landscape.left : PAGE.portrait.left;

      this.doc.setDrawColor(...COLORS.hairline);
      this.doc.setLineWidth(0.4);
      this.doc.line(margin, height - 30, width - margin, height - 30);

      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(6.3);
      this.doc.setTextColor(...COLORS.faint);
      this.doc.text(
        `PNA · Informe ejecutivo de clase · Generado el ${this.generatedAt}`,
        margin,
        height - 20,
      );
      this.doc.text(`Página ${page} de ${pages}`, width - margin, height - 20, {
        align: 'right',
      });
    }
  }
}
