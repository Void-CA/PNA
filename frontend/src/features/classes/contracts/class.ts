import type { ClassAnalytics, PartialStatus } from './analytics';
import type { AnalysisDataset } from './analysisDataset';
import type { CourseAnalysis } from './course';
import type { ClassMetadata } from './metadata';

export interface PartialInfo {
  id: number;
  ordinal: number;
  label: string;
  status: PartialStatus;
  status_reason: 'exam' | null;
  planned_total: number | null;
  expected_total: number;
  observed_total: number | null;
  pending_total: number | null;
  has_grades: boolean;
  has_applied_grades: boolean;
  has_attendance: boolean;
  import_count: number;
  last_import_at: number | null;
}

export interface ClassInconsistency {
  code: string;
  message: string;
}

export interface ImportInfo {
  id: number;
  file_name: string;
  kind: string;
  imported_at: number;
  stored_path: string | null;
  active: boolean;
}

export interface ClassDetail {
  class_group_id: number;
  metadata: ClassMetadata;
  partials: PartialInfo[];
  imports: ImportInfo[];
  course: CourseAnalysis;
  analytics: ClassAnalytics;
  dataset: AnalysisDataset | null;
  inconsistencies: ClassInconsistency[];
  pinned: boolean;
  archived: boolean;
  last_opened_at: number | null;
}

export interface ClassListItem {
  class_group_id: number;
  period: string;
  course_code: string;
  course_name: string;
  group_label: string;
  year_label: string | null;
  program_label: string | null;
  student_count: number;
  partial_count: number;
  average_final: number | null;
  approved_count: number;
  finals_are_definitive: boolean;
  attendance_pct: number | null;
  last_import_at: number | null;
  last_opened_at: number | null;
  pinned: boolean;
  archived: boolean;
  archived_at: number | null;
  open_count: number;
}
