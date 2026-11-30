import type {
  ExistingImportInfo,
  FileImportPreview,
  ImportPreview,
} from '@/features/imports/contracts';

export interface BatchConflict {
  key: string;
  kind: 'grades' | 'attendance';
  ordinal: number;
  courseName: string;
  files: FileImportPreview[];
}

export interface PendingUpdate {
  file: FileImportPreview;
  existing: ExistingImportInfo;
}

export interface ImportValidation {
  missing: number;
  conflicts: BatchConflict[];
  updates: PendingUpdate[];
  ready: boolean;
}

export function validateImportBatch(
  preview: ImportPreview | null,
  includedFiles: FileImportPreview[],
  assignments: Record<string, number>,
): ImportValidation {
  if (!preview) {
    return {
      missing: 0,
      conflicts: [],
      updates: [],
      ready: false,
    };
  }

  const missing = includedFiles.filter((file) => !assignments[file.path]).length;
  const conflictsByKey = new Map<string, BatchConflict>();
  const updates: PendingUpdate[] = [];

  for (const file of includedFiles) {
    const ordinal = assignments[file.path];
    if (!ordinal) continue;

    const key = `${file.metadata.period}|${file.metadata.course_code}|${file.metadata.group_label}|${ordinal}|${file.kind}`;
    const conflict = conflictsByKey.get(key);
    if (conflict) {
      conflict.files.push(file);
    } else {
      conflictsByKey.set(key, {
        key,
        kind: file.kind,
        ordinal,
        courseName:
          file.metadata.course_name ?? file.metadata.course_code ?? 'la clase',
        files: [file],
      });
    }

    const existing = file.existing_imports.find(
      (item) =>
        !item.identical &&
        item.kind === file.kind &&
        item.partial_ordinal === ordinal,
    );
    if (existing) {
      updates.push({ file, existing });
    }
  }

  const conflicts = Array.from(conflictsByKey.values()).filter(
    (conflict) => conflict.files.length > 1,
  );

  return {
    missing,
    conflicts,
    updates,
    ready: includedFiles.length > 0 && missing === 0 && conflicts.length === 0,
  };
}
