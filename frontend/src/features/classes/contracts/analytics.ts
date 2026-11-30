import type { MaxScoreSource } from './gradebook';

export type WeightBasis = 'official' | 'max_score' | 'equal';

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
  | 'negative_alignment';

export type EvaluationRole = 'instrument' | 'component';

export interface Concentration {
  lost_points: number | null;
  loss_per_participant: number | null;
  roster_loss_contribution: number | null;
  share: number | null;
  validity: Validity;
  notes: MetricNote[];
}

export interface Alignment {
  rho: number | null;
  ci_low: number | null;
  ci_high: number | null;
  tau_b: number | null;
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
  role: EvaluationRole;
  weight: number;
  weight_basis: WeightBasis;
  max_score: number | null;
  max_score_source: MaxScoreSource;
  evaluated_count: number;
  coverage: number;
  mean_pct: number | null;
  deficit_pct: number | null;
  concentration: Concentration | null;
  alignment: Alignment | null;
}

export interface PartialEvaluationAnalytics {
  roster_size: number;
  weight_basis: WeightBasis;
  evaluations: EvaluationAnalytics[];
}

export interface ClassAnalytics {
  partial1: PartialEvaluationAnalytics | null;
  partial2: PartialEvaluationAnalytics | null;
}
