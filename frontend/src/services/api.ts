import { invoke } from '@tauri-apps/api/core';
import { open, save } from '@tauri-apps/plugin-dialog';

import type {
  AppInfo,
  AttendanceSheet,
  BackupInfo,
  ClassScope,
  ClassDetail,
  ClassListItem,
  CommitImportInput,
  ImportPreview,
  ImportResult,
} from '../types/domain';

export class ApiError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

function normalizeError(error: unknown): ApiError {
  if (typeof error === 'string') {
    return new ApiError('unknown', error);
  }

  if (error && typeof error === 'object') {
    const candidate = error as { code?: string; message?: string };
    if (candidate.message) {
      return new ApiError(candidate.code ?? 'unknown', candidate.message);
    }
  }

  return new ApiError('unknown', 'Ocurrió un error inesperado');
}

async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    throw normalizeError(error);
  }
}

export const api = {
  previewImport(paths: string[]): Promise<ImportPreview> {
    return call<ImportPreview>('preview_import', { paths });
  },

  commitImport(input: CommitImportInput): Promise<ImportResult> {
    return call<ImportResult>('commit_import', { input });
  },

  listClasses(scope: ClassScope = 'active'): Promise<ClassListItem[]> {
    return call<ClassListItem[]>('list_classes', { scope });
  },

  setClassPinned(classGroupId: number, pinned: boolean): Promise<void> {
    return call<void>('set_class_pinned', {
      class_group_id: classGroupId,
      pinned,
    });
  },

  setClassArchived(classGroupId: number, archived: boolean): Promise<void> {
    return call<void>('set_class_archived', {
      class_group_id: classGroupId,
      archived,
    });
  },

  touchClass(classGroupId: number): Promise<void> {
    return call<void>('touch_class', { class_group_id: classGroupId });
  },

  inspectBackup(path: string): Promise<BackupInfo> {
    return call<BackupInfo>('inspect_backup', { path });
  },

  stageRestore(path: string): Promise<BackupInfo> {
    return call<BackupInfo>('stage_restore', { path });
  },

  restartApp(): Promise<void> {
    return call<void>('restart_app');
  },

  getClass(classGroupId: number): Promise<ClassDetail> {
    return call<ClassDetail>('get_class', { class_group_id: classGroupId });
  },

  deleteClass(classGroupId: number): Promise<void> {
    return call<void>('delete_class', { class_group_id: classGroupId });
  },

  getAppInfo(): Promise<AppInfo> {
    return call<AppInfo>('get_app_info');
  },

  async backupDatabase(): Promise<boolean> {
    const path = await save({
      defaultPath: 'pna-backup.db',
      filters: [{ name: 'SQLite', extensions: ['db'] }],
    });
    if (!path) return false;
    await call<void>('backup_database', { path });
    return true;
  },

  getAttendanceSheet(partialId: number): Promise<AttendanceSheet> {
    return call<AttendanceSheet>('get_attendance_sheet', { partial_id: partialId });
  },

  setAttendance(
    partialId: number,
    sessionId: number,
    enrollmentId: number,
    attendanceState: string,
  ): Promise<AttendanceSheet> {
    return call<AttendanceSheet>('set_attendance', {
      partial_id: partialId,
      session_id: sessionId,
      enrollment_id: enrollmentId,
      attendance_state: attendanceState,
    });
  },

  bulkSetAttendance(
    partialId: number,
    sessionId: number,
    attendanceState: string,
  ): Promise<AttendanceSheet> {
    return call<AttendanceSheet>('bulk_set_attendance', {
      partial_id: partialId,
      session_id: sessionId,
      attendance_state: attendanceState,
    });
  },

  createAttendanceSession(
    partialId: number,
    date: string,
    label?: string,
  ): Promise<AttendanceSheet> {
    return call<AttendanceSheet>('create_attendance_session', {
      partial_id: partialId,
      date,
      label: label ?? null,
    });
  },

  updateAttendanceSession(
    sessionId: number,
    date: string,
    label?: string,
  ): Promise<AttendanceSheet> {
    return call<AttendanceSheet>('update_attendance_session', {
      session_id: sessionId,
      date,
      label: label ?? null,
    });
  },

  deleteAttendanceSession(sessionId: number): Promise<AttendanceSheet> {
    return call<AttendanceSheet>('delete_attendance_session', {
      session_id: sessionId,
    });
  },
};

export async function pickBackupFile(): Promise<string | null> {
  const selected = await open({
    multiple: false,
    directory: false,
    filters: [
      { name: 'Copia de PNA', extensions: ['db', 'sqlite', 'backup'] },
    ],
  });

  return typeof selected === 'string' ? selected : null;
}

export async function pickExcelFiles(): Promise<string[]> {
  const selected = await open({
    multiple: true,
    directory: false,
    filters: [{ name: 'Excel', extensions: ['xls', 'xlsx'] }],
  });

  if (!selected) {
    return [];
  }

  return Array.isArray(selected) ? selected : [selected];
}
