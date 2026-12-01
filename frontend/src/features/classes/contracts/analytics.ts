import type { EvaluationKind, MaxScoreSource } from './gradebook';

export type WeightBasis = 'official' | 'max_score' | 'equal';

export type PartialStatus = 'open' | 'closed';

export type DataStatus = 'complete' | 'partial' | 'unknown';

export type IntervalKind = 'confidence' | 'bounds';

export interface Interval {
  low: number;
  high: number;
  level: number;
  kind: IntervalKind;
}

export type Validity =
  | 'valid'
  | 'provisional'
  | 'insufficient'
  | 'not_applicable';

export type MetricNote =
  | 'zero_variance'
  | 'ceiling'
  | 'floor'
  | 'max_inferred'
  | 'max_unknown'
  | 'low_coverage'
  | 'insufficient_sample'
  | 'ci_includes_zero'
  | 'weight_assumed'
  | 'weight_from_max_score'
  | 'excluded_component'
  | 'heterogeneous_max'
  | 'out_of_range'
  | 'no_loss'
  | 'too_few_evaluations'
  | 'negative_alignment'
  | 'all_zero'
  | 'pending_evaluations'
  | 'planned_mismatch'
  | 'structure_unknown'
  | 'sensitive_to_weights'
  | 'sensitive_to_composition'
  | 'sensitive_to_reference'
  | 'missing_not_at_random'
  | 'exam_without_instrument';

export type EvaluationRole = 'instrument' | 'component';

export type ConsistencyBand = 'stable' | 'moderate' | 'variable' | 'unknown';

export interface StudentConsistency {
  carnet: string;
  name: string;
  evaluations_used: number;
  ordinary_count: number;
  coverage: number;
  mean_pct: number | null;
  sd_pct: number | null;
  range_pct: number | null;
  sd_percentile: number | null;
  band: ConsistencyBand;
  validity: Validity;
  notes: MetricNote[];
}

export interface Concentration {
  lost_points: number | null;
  loss_per_participant: number | null;
  roster_loss_contribution: number | null;
  share: number | null;
  share_ci: Interval | null;
  share_weight_range: Interval | null;
  share_composition_range: Interval | null;
  share_bounds: Interval | null;
  validity: Validity;
  notes: MetricNote[];
}

export interface Alignment {
  rho: number | null;
  ci_low: number | null;
  ci_high: number | null;
  tau_b: number | null;
  loo_range: Interval | null;
  loo_sign_changes: boolean;
  missingness_gap: number | null;
  missingness_flagged: boolean;
  n: number;
  coverage: number;
  sd_pct: number;
  at_max_pct: number;
  at_min_pct: number;
  reference: string;
  validity: Validity;
  notes: MetricNote[];
}

export interface EvaluationAnalytics {
  id: string;
  name: string;
  position: number;
  kind: EvaluationKind;
  role: EvaluationRole;
  weight: number;
  weight_basis: WeightBasis;
  max_score: number | null;
  max_score_source: MaxScoreSource;
  evaluated_count: number;
  coverage: number;
  /** Todos los estudiantes tienen 0: probablemente aún no se realizó. */
  all_zero: boolean;
  mean_pct: number | null;
  deficit_pct: number | null;
  concentration: Concentration | null;
  alignment: Alignment | null;
}

export type ExamSource = 'evaluation' | 'aggregate' | 'both';

export interface ExamAnalytics {
  evaluation_id: string | null;
  source: ExamSource;
  weight: number | null;
  official_mean: number | null;
  mean_pct: number | null;
  evaluated_count: number;
  coverage: number;
  ordinary_mean_pct: number | null;
  gap_pct: number | null;
  association: Alignment | null;
  validity: Validity;
  notes: MetricNote[];
}

export interface PartialEvaluationAnalytics {
  roster_size: number;
  status: PartialStatus;
  planned_total: number | null;
  evaluated_weight: number;
  observed_weight: number;
  pending_weight: number | null;
  data_status: DataStatus;
  weight_basis: WeightBasis;
  evaluations: EvaluationAnalytics[];
  consistency: StudentConsistency[];
  exam: ExamAnalytics | null;
}

export type ProjectionPhase = 'partial1' | 'partial2' | 'definitive';

export type ProjectionStatus =
  | 'definitive'
  | 'assured'
  | 'feasible'
  | 'conditional'
  | 'risky'
  | 'impossible'
  | 'unknown';

export type ScenarioKind =
  | 'threshold'
  | 'conservative'
  | 'central'
  | 'favorable';

export interface ProjectionScenario {
  kind: ScenarioKind;
  np2_final: number | null;
  final_grade: number | null;
  passed: boolean | null;
  rate: number | null;
  provisional: boolean;
}

export interface StudentProjection {
  carnet: string;
  name: string;
  phase: ProjectionPhase;
  np1: number | null;
  np2_current: number | null;
  np2_evaluated: number | null;
  np2_lost: number | null;
  np2_max_achievable: number | null;
  final_grade: number | null;
  passed: boolean | null;
  need_remaining: number | null;
  remaining_min: number | null;
  remaining_max: number | null;
  required_rate_low: number | null;
  required_rate_high: number | null;
  required_percentile: number | null;
  percentile_n: number;
  percentile_provisional: boolean;
  scenarios: ProjectionScenario[];
  status: ProjectionStatus;
  notes: MetricNote[];
}

export interface ClassProjection {
  phase: ProjectionPhase;
  partial1_status: PartialStatus;
  partial2_status: PartialStatus;
  planned_total: number | null;
  observed_weight: number;
  pending_weight: number | null;
  data_status: DataStatus;
  students: StudentProjection[];
}

export interface ClassAnalytics {
  partial1: PartialEvaluationAnalytics | null;
  partial2: PartialEvaluationAnalytics | null;
  projection: ClassProjection | null;
}
