import { pickFiles } from '@/shared/api/dialogs';
import { call } from '@/shared/api/invoke';

import type { CommitImportInput, ImportPreview, ImportResult } from './contracts';

export function previewImport(paths: string[]): Promise<ImportPreview> {
  return call<ImportPreview>('preview_import', { paths });
}

export function commitImport(input: CommitImportInput): Promise<ImportResult> {
  return call<ImportResult>('commit_import', { input });
}

export function pickExcelFiles(): Promise<string[]> {
  return pickFiles([{ name: 'Excel', extensions: ['xls', 'xlsx'] }]);
}
