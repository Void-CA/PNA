import { save } from '@tauri-apps/plugin-dialog';
import { jsPDF } from 'jspdf';

import { saveBytes } from '@/shared/api/files';

const CSV_FILTER = [{ name: 'CSV', extensions: ['csv'] }];
const PDF_FILTER = [{ name: 'PDF', extensions: ['pdf'] }];

async function saveFile(
  defaultPath: string,
  bytes: Uint8Array,
  filters: { name: string; extensions: string[] }[],
): Promise<boolean> {
  const path = await save({ defaultPath, filters });
  if (!path) return false;
  await saveBytes(path, bytes);
  return true;
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export async function saveCsv(defaultPath: string, rows: unknown[][]): Promise<boolean> {
  const content = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  const bytes = new TextEncoder().encode(`\uFEFF${content}`);
  return saveFile(defaultPath, bytes, CSV_FILTER);
}

export async function savePdf(defaultPath: string, doc: jsPDF): Promise<boolean> {
  const buffer = doc.output('arraybuffer');
  return saveFile(defaultPath, new Uint8Array(buffer), PDF_FILTER);
}

export function safeName(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/_+/g, '_');
}
