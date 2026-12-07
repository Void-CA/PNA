import type {
  ClassProjection,
  ConsistencyBand,
  DataStatus,
  EvaluationRole,
  PartialStatus,
  WeightBasis,
} from './analytics';
import type { AttendanceRight } from '@/features/classes/lib/risk';
import type {
  AcademicStatus,
  EvaluationKind,
  MaxScoreSource,
} from './gradebook';

/**
 * Dataset canónico para las exploraciones de Análisis.
 *
 * Lo construye el backend con las mismas reglas de normalización y
 * ponderación que la analítica. El frontend no debe reconstruir `GradeValue`
 * para analizar: consume estas estructuras.
 */
export interface AnalysisDataset {
  students: AnalysisStudent[];
  evaluations: AnalysisEvaluation[];
  partials: AnalysisPartials;
  scores: AnalysisScore[];
  profiles: AnalysisProfile[];
  attendance: AnalysisAttendance[];
  projections: ClassProjection | null;
  evidence: AnalysisDatasetEvidence;
}

export interface AnalysisPartials {
  partial1: AnalysisPartialInfo | null;
  partial2: AnalysisPartialInfo | null;
}

export interface AnalysisStudent {
  carnet: string;
  name: string;
  program: string | null;
}

export interface AnalysisPartialInfo {
  ordinal: number;
  status: PartialStatus;
  planned_total: number | null;
  evaluated_weight: number;
  observed_weight: number;
  pending_weight: number | null;
  data_status: DataStatus;
  weight_basis: WeightBasis;
  has_attendance: boolean;
  student_count: number;
}

export interface AnalysisEvaluation {
  id: string;
  name: string;
  position: number;
  partial: number;
  kind: EvaluationKind;
  role: EvaluationRole;
  max_score: number | null;
  max_score_source: MaxScoreSource;
  weight: number;
  weight_basis: WeightBasis;
  applied: boolean;
  all_zero: boolean;
  evaluated_count: number;
  coverage: number;
}

export type AnalysisMissingReason =
  | 'not_recorded'
  | 'absent'
  | 'withdrawn'
  | 'label'
  | 'max_unknown'
  | 'out_of_range'
  | 'all_zero'
  | 'not_applied';

export interface AnalysisScore {
  carnet: string;
  evaluation_id: string;
  partial: number;
  pct: number | null;
  missing_reason: AnalysisMissingReason | null;
}

export interface AnalysisProfile {
  carnet: string;
  name: string;
  partial1: AnalysisPartialProfile | null;
  partial2: AnalysisPartialProfile | null;
  final_grade: number | null;
  final_is_definitive: boolean;
  final_top: number | null;
  final_percentile: number | null;
  outcome: AcademicStatus;
  attendance_pct: number | null;
  attendance_right: AttendanceRight;
}

export interface AnalysisPartialProfile {
  np: number;
  np_source: 'official' | 'computed' | 'missing';
  percentile: number | null;
  top: number | null;
  in_progress: boolean;
  ordinary_pct: number | null;
  exam_pct: number | null;
  context_gap: number | null;
  mean_pct: number | null;
  sd_pct: number | null;
  range_pct: number | null;
  evaluations_used: number;
  ordinary_count: number;
  coverage: number;
  consistency_band: ConsistencyBand;
  attendance_pct: number | null;
  attendance_right: AttendanceRight;
}

export interface AnalysisAttendance {
  carnet: string;
  partial: number;
  pct: number | null;
  official_pct: number | null;
  right: AttendanceRight;
  present: number;
  absent: number;
  justified: number;
  other: number;
  not_recorded: number;
  total_sessions: number;
}

export interface AnalysisDatasetEvidence {
  student_count: number;
  partial1: AnalysisPartialEvidence | null;
  partial2: AnalysisPartialEvidence | null;
  roster: AnalysisRosterEvidence;
}

export interface AnalysisPartialEvidence {
  status: PartialStatus;
  data_status: DataStatus;
  weight_basis: WeightBasis;
  roster_size: number;
  coverage_by_evaluation: AnalysisEvaluationCoverage[];
  missing_by_reason: AnalysisMissingCount[];
  all_zero_evaluation_ids: string[];
  max_source_counts: AnalysisMaxSourceCount[];
  profiles_with_ordinary: number;
  profiles_with_context_gap: number;
}

export interface AnalysisEvaluationCoverage {
  evaluation_id: string;
  evaluated_count: number;
  coverage: number;
}

export interface AnalysisMissingCount {
  reason: AnalysisMissingReason;
  count: number;
}

export interface AnalysisMaxSourceCount {
  source: MaxScoreSource;
  count: number;
}

export interface AnalysisRosterEvidence {
  partial1: number;
  partial2: number;
  attendance1: number;
  attendance2: number;
  only_partial1: number;
  only_partial2: number;
}
