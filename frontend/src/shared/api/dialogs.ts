import { open } from '@tauri-apps/plugin-dialog';

export interface FileFilter {
  name: string;
  extensions: string[];
}

export async function pickFiles(filters: FileFilter[]): Promise<string[]> {
  const selected = await open({
    multiple: true,
    directory: false,
    filters,
  });

  if (!selected) {
    return [];
  }

  return Array.isArray(selected) ? selected : [selected];
}

export async function pickFile(filters: FileFilter[]): Promise<string | null> {
  const selected = await open({
    multiple: false,
    directory: false,
    filters,
  });

  return typeof selected === 'string' ? selected : null;
}
