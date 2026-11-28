import type { CourseAnalysis } from '@/features/classes/domain/course';
import type { ClassMetadata, ParseWarning } from '@/features/classes/domain/metadata';

export interface DuplicateInfo {
  import_id: number;
  class_group_id: number;
  period: string;
  course_name: string;
  group_label: string;
  partial_ordinal: number;
  imported_at: number;
}

export interface FileImportPreview {
  path: string;
  file_name: string;
  file_hash: string;
  size_bytes: number;
  kind: 'grades' | 'attendance';
  metadata: ClassMetadata;
  student_count: number;
  evaluation_count: number;
  session_count: number;
  suggested_partial: number | null;
  duplicate: DuplicateInfo | null;
  warnings: ParseWarning[];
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

export interface ImportResult {
  persisted: boolean;
  courses: ImportedCourse[];
}
