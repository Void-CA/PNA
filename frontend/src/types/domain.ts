export type AcademicStatus =
  | 'Approved'
  | 'OnTrack'
  | 'Warning'
  | 'Critical'
  | 'Failed'
  | 'InProgress';

export type GradeValue =
  | { status: 'numeric'; value: number }
  | { status: 'fraction'; value: { obtained: number; total: number } }
  | { status: 'withdrawn' }
  | { status: 'absent' }
  | { status: 'label'; value: string };

export type AttendanceState =
  | 'present'
  | 'absent'
  | 'justified'
  | 'not_recorded'
  | { other: string };

export interface ClassMetadata {
  period: string | null;
  course_code: string | null;
  course_name: string | null;
  group_label: string | null;
  year_label: string | null;
  program_label: string | null;
  description_lines: string[];
}

export interface ParseWarning {
  code: string;
  message: string;
  row: number | null;
  column: number | null;
}

export interface EvaluationSummary {
  id: string;
  name: string;
  position: number;
  max_score: number | null;
  weight_percent: number | null;
  average: number | null;
  std_dev: number | null;
  highest_score: number | null;
  lowest_score: number | null;
  evaluated_count: number;
  missing_count: number;
  applied: boolean;
}

export interface StudentPartialSummary {
  carnet: string;
  name: string;
  email: string | null;
  program: string | null;
  np: number;
  official_np: number | null;
  computed_np: number;
  declared_total: number;
  grades: GradeValue[];
  lost_points: number | null;
  progress_pct: number | null;
  percentile: number | null;
  status: AcademicStatus;
  official_final: number | null;
  points_needed_in_p2: number;
  mathematically_possible: boolean;
}

export interface PartialClassSummary {
  student_count: number;
  evaluation_count: number;
  declared_total: number;
  overall_average: number | null;
  overall_std_dev: number | null;
  approved_count: number;
  failed_count: number;
  on_track_count: number;
  warning_count: number;
  critical_count: number;
  in_progress_count: number;
}

export interface PartialAnalysis {
  metadata: ClassMetadata;
  evaluations: EvaluationSummary[];
  students: StudentPartialSummary[];
  class: PartialClassSummary;
  warnings: ParseWarning[];
}

export interface AttendanceStudentSummary {
  carnet: string;
  name: string;
  program: string | null;
  present: number;
  absent: number;
  justified: number;
  other: number;
  not_recorded: number;
  total_sessions: number;
  pct: number | null;
  official_pct: number | null;
  states: AttendanceState[];
}

export interface AttendanceSessionSummary {
  label: string;
  date: string | null;
  position: number;
  present: number;
  absent: number;
  justified: number;
  other: number;
  not_recorded: number;
  held: boolean;
}

export interface AttendanceClassSummary {
  student_count: number;
  session_count: number;
  held_sessions: number;
  overall_pct: number | null;
  at_risk_count: number;
}

export interface AttendanceAnalysis {
  metadata: ClassMetadata;
  sessions: AttendanceSessionSummary[];
  students: AttendanceStudentSummary[];
  class: AttendanceClassSummary;
  warnings: ParseWarning[];
}

export interface CourseStudentSummary {
  carnet: string;
  name: string;
  program: string | null;
  np1: number | null;
  np2: number | null;
  final_grade: number | null;
  passed: boolean | null;
  points_needed_in_p2: number | null;
  mathematically_possible: boolean | null;
  status: AcademicStatus;
  official_final: number | null;
  attendance_pct: number | null;
}

export interface CourseClassSummary {
  student_count: number;
  partial1_students: number;
  partial2_students: number;
  approved_count: number;
  failed_count: number;
  in_progress_count: number;
  average_final: number | null;
}

export interface CourseAnalysis {
  metadata: ClassMetadata;
  partial1: PartialAnalysis | null;
  partial2: PartialAnalysis | null;
  attendance1: AttendanceAnalysis | null;
  attendance2: AttendanceAnalysis | null;
  students: CourseStudentSummary[];
  class: CourseClassSummary;
}

export interface PartialInfo {
  id: number;
  ordinal: number;
  label: string;
  has_grades: boolean;
  has_attendance: boolean;
  import_count: number;
  last_import_at: number | null;
}

export interface ImportInfo {
  id: number;
  file_name: string;
  kind: string;
  imported_at: number;
  stored_path: string | null;
}

export interface ClassDetail {
  class_group_id: number;
  metadata: ClassMetadata;
  partials: PartialInfo[];
  imports: ImportInfo[];
  course: CourseAnalysis;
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
  attendance_pct: number | null;
  last_import_at: number | null;
  last_opened_at: number | null;
  pinned: boolean;
  archived: boolean;
  archived_at: number | null;
  open_count: number;
}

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

export interface AppInfo {
  version: string;
  database_path: string;
  data_dir: string;
  class_count: number;
  student_count: number;
  schema_version: number;
}

export interface AttendanceSessionDto {
  id: number;
  date: string;
  label: string;
  position: number;
  held: boolean;
}

export interface AttendanceSheetStudent {
  enrollment_id: number;
  carnet: string;
  name: string;
  states: AttendanceState[];
}

export interface AttendanceSheet {
  partial_id: number;
  ordinal: number;
  metadata: ClassMetadata;
  sessions: AttendanceSessionDto[];
  students: AttendanceSheetStudent[];
}

export interface BackupInfo {
  class_count: number;
  student_count: number;
  partial_count: number;
  schema_version: number;
  modified_at: number | null;
}

export type ClassScope = 'active' | 'archived' | 'all';
export type Density = 'comfortable' | 'compact';
