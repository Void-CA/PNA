import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { ClassMetadata, ParseWarning } from '@/features/classes/contracts/metadata';

export interface ExistingImportInfo {
  import_id: number;
  class_group_id: number;
  partial_ordinal: number;
  kind: 'grades' | 'attendance';
  file_name: string;
  imported_at: number;
  student_count: number;
  /** Evaluaciones para notas; sesiones para asistencia. */
  item_count: number;
  /** El archivo o sus datos coinciden exactamente con la versión activa. */
  identical: boolean;
  active: boolean;
  source_modified_at: number | null;
}

export interface FileImportPreview {
  path: string;
  file_name: string;
  file_hash: string;
  content_hash: string;
  size_bytes: number;
  kind: 'grades' | 'attendance';
  metadata: ClassMetadata;
  student_count: number;
  evaluation_count: number;
  session_count: number;
  suggested_partial: number | null;
  existing_imports: ExistingImportInfo[];
  warnings: ParseWarning[];
  source_modified_at: number | null;
}

export interface PreviewGroup {
  key: string;
  metadata: ClassMetadata;
  files: number[];
}

export interface ImportPreview {
  files: FileImportPreview[];
  groups: PreviewGroup[];
}

export interface ImportAssignment {
  path: string;
  partial_ordinal: number;
  allow_older?: boolean;
}

export interface CommitImportInput {
  files: ImportAssignment[];
  persist: boolean;
}

export interface ImportedCourse {
  class_group_id: number | null;
  metadata: ClassMetadata;
  course: CourseAnalysis;
}

export interface ClassImportFailure {
  metadata: ClassMetadata;
  code: string;
  message: string;
}

export interface ImportResult {
  persisted: boolean;
  courses: ImportedCourse[];
  failures: ClassImportFailure[];
}
