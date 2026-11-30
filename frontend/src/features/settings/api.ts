import { save } from '@tauri-apps/plugin-dialog';

import { pickFile } from '@/shared/api/dialogs';
import { call } from '@/shared/api/invoke';

import type { AppInfo, BackupInfo } from './contracts';

export function getAppInfo(): Promise<AppInfo> {
  return call<AppInfo>('get_app_info');
}

export async function backupDatabase(): Promise<boolean> {
  const path = await save({
    defaultPath: 'pna-backup.db',
    filters: [{ name: 'SQLite', extensions: ['db'] }],
  });
  if (!path) return false;
  await call<void>('backup_database', { path });
  return true;
}

export function inspectBackup(path: string): Promise<BackupInfo> {
  return call<BackupInfo>('inspect_backup', { path });
}

export function stageRestore(path: string): Promise<BackupInfo> {
  return call<BackupInfo>('stage_restore', { path });
}

export function restartApp(): Promise<void> {
  return call<void>('restart_app');
}

export function pickBackupFile(): Promise<string | null> {
  return pickFile([
    { name: 'Copia de PNA', extensions: ['db', 'sqlite', 'backup'] },
  ]);
}
