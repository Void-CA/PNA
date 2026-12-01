import type {
  AcademicRisk,
  AttendanceRight,
} from '@/features/classes/lib/risk';

import type { AttendanceAnalysis } from './attendance';
import type { AcademicStatus, PartialAnalysis } from './gradebook';
import type { ClassMetadata } from './metadata';

export interface CourseStudentSummary {
  carnet: string;
  name: string;
  program: string | null;
  np1: number | null;
  np2: number | null;
  final_grade: number | null;
  final_is_definitive: boolean;
  passed: boolean | null;
  points_needed_in_p2: number | null;
  mathematically_possible: boolean | null;
  status: AcademicStatus;
  risk: AcademicRisk;
  attendance_right: AttendanceRight;
  official_final: number | null;
  computed_final: number | null;
  final_source: 'official' | 'computed' | 'missing';
  final_discrepancy: number | null;
  attendance_pct: number | null;
}

export interface CourseClassSummary {
  student_count: number;
  partial1_students: number;
  partial2_students: number;
  approved_count: number;
  failed_count: number;
  in_progress_count: number;
  attention_count: number;
  at_risk_count: number;
  high_risk_count: number;
  risk_count: number;
  no_data_count: number;
  attendance_right_lost_count: number;
  average_final: number | null;
  finals_are_definitive: boolean;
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
