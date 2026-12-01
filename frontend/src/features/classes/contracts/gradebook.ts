import type { AcademicRisk } from '@/features/classes/lib/risk';

import type { ClassMetadata, ParseWarning } from './metadata';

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
  | { status: 'not_recorded' }
  | { status: 'label'; value: string };

export type MaxScoreSource = 'fraction' | 'weight' | 'observed' | 'unknown';

export type EvaluationKind = 'ordinary' | 'exam';

export interface EvaluationSummary {
  id: string;
  name: string;
  position: number;
  kind: EvaluationKind;
  max_score: number | null;
  max_score_source: MaxScoreSource;
  weight_percent: number | null;
  average: number | null;
  std_dev: number | null;
  highest_score: number | null;
  lowest_score: number | null;
  evaluated_count: number;
  missing_count: number;
  applied: boolean;
  /** Todos los estudiantes tienen 0: probablemente aún no se realizó. */
  all_zero: boolean;
}

export interface StudentPartialSummary {
  carnet: string;
  name: string;
  email: string | null;
  program: string | null;
  np: number;
  np_source: 'official' | 'computed' | 'missing';
  official_np: number | null;
  computed_np: number;
  declared_total: number;
  grades: GradeValue[];
  lost_points: number | null;
  progress_pct: number | null;
  percentile: number | null;
  risk: AcademicRisk;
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
