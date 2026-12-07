import type { jsPDF } from 'jspdf';

import { COLORS } from './theme';

let cachedLogo: Promise<string | null> | null = null;

/**
 * Carga el logo de PNA como data URL. En el webview de Tauri el asset público
 * está en `/pna.png`; si no se puede leer, el reporte usa un fallback vectorial.
 */
export function loadLogoDataUrl(): Promise<string | null> {
  if (!cachedLogo) {
    cachedLogo = (async () => {
      try {
        const response = await fetch('/pna.png');
        if (!response.ok) return null;
        const blob = await response.blob();
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let binary = '';
        for (const byte of bytes) binary += String.fromCharCode(byte);
        return `data:image/png;base64,${btoa(binary)}`;
      } catch {
        return null;
      }
    })();
  }
  return cachedLogo;
}

/** Dibuja el logo PNA o un fallback vectorial con la misma identidad. */
export function drawLogo(
  doc: jsPDF,
  x: number,
  y: number,
  size: number,
  dataUrl: string | null,
): void {
  if (dataUrl) {
    try {
      doc.addImage(dataUrl, 'PNG', x, y, size, size);
      return;
    } catch {
      // Si el PNG no se puede incrustar, se dibuja el fallback.
    }
  }

  const radius = size * 0.22;
  doc.setFillColor(...COLORS.accent);
  doc.roundedRect(x, y, size, size, radius, radius, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(size * 0.4);
  doc.setTextColor(255, 255, 255);
  doc.text('P', x + size * 0.38, y + size * 0.64, { align: 'center' });

  const barWidth = size * 0.06;
  doc.setFillColor(153, 246, 228);
  doc.roundedRect(
    x + size * 0.6,
    y + size * 0.68,
    barWidth,
    size * 0.18,
    1,
    1,
    'F',
  );
  doc.setFillColor(94, 234, 212);
  doc.roundedRect(
    x + size * 0.69,
    y + size * 0.62,
    barWidth,
    size * 0.24,
    1,
    1,
    'F',
  );
  doc.setFillColor(204, 251, 241);
  doc.roundedRect(
    x + size * 0.78,
    y + size * 0.55,
    barWidth,
    size * 0.31,
    1,
    1,
    'F',
  );
}
