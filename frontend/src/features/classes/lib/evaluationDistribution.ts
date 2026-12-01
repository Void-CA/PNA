import type { EvaluationRole } from '@/features/classes/contracts/analytics';
import type {
  EvaluationKind,
  EvaluationSummary,
  GradeValue,
  MaxScoreSource,
  PartialAnalysis,
  StudentPartialSummary,
} from '@/features/classes/contracts/gradebook';
import { mean, median, stdDev } from '@/shared/lib/metrics';

/**
 * Contrato estadístico canónico para las evaluaciones.
 *
 * Esta capa clasifica los datos, calcula diagnósticos y construye los bins
 * canónicos. No conoce React, rutas ni componentes visuales. Es la fuente
 * estadística del overview y la tabla; el detalle conserva su histograma de
 * 10 bins mientras migra el resto de sus métricas.
 */

export const CANONICAL_BIN_COUNT = 10;
export const CANONICAL_BIN_WIDTH = 10;

const EPSILON = 1e-9;

export type DistributionState =
  | 'component'
  | 'no_numeric_data'
  | 'all_zero'
  | 'max_unknown'
  | 'single_value'
  | 'insufficient'
  | 'concentrated'
  | 'valid';

export type MaxConfidence = 'known' | 'inferred' | 'unknown';

export type EligibilitySource =
  | 'group_roster'
  | 'partial_students'
  | 'unknown';

export interface DistributionThresholds {
  /** Mínimo de notas numéricas válidas para construir un histograma. */
  minValidCount: number;
  /**
   * Cobertura mínima sobre la población elegible. Se mantiene en el contrato
   * para cuando exista un roster; con `eligibleCount = null` no se aplica.
   */
  minCoverage: number;
  /** Proporción máxima de notas válidas en un bin canónico. */
  concentrationShare: number;
}

export const DEFAULT_DISTRIBUTION_THRESHOLDS: DistributionThresholds = {
  minValidCount: 10,
  minCoverage: 0.5,
  concentrationShare: 0.9,
};

export interface DistributionDiagnostics {
  /** Estudiantes que aparecen en `partial.students`. */
  observedCount: number;
  /** Población elegible conocida; null mientras no exista un roster. */
  eligibleCount: number | null;
  eligibilitySource: EligibilitySource;
  /** Notas numéricas o fraccionarias, incluidas las anomalías. */
  numericCount: number;
  /** Notas numéricas dentro del rango 0–100 % del máximo. */
  validCount: number;
  labelCount: number;
  /** RM: retirado en esa evaluación, no es una nota faltante. */
  withdrawnCount: number;
  /** NP / N/P: no presentado. */
  absentCount: number;
  /** Celda vacía o sin dato. */
  notRecordedCount: number;
  /** absentCount + notRecordedCount. */
  missingCount: number;
  /** Notas numéricas fuera del rango 0–100 %. */
  anomalyCount: number;
  /** false cuando no hay máximo confiable para evaluar el rango. */
  anomaliesAssessable: boolean;
  /** validCount / eligibleCount; null mientras eligibleCount sea null. */
  coverage: number | null;
  /** Bin canónico con más notas válidas / validCount. */
  maxShare: number | null;
  /** Derivado de los valores numéricos; requiere numericCount > 0. */
  allZero: boolean;
  /** Derivado de los valores numéricos; requiere numericCount > 0. */
  allEqual: boolean;
  sampleSufficient: boolean;
}

export interface EvaluationDistribution {
  id: string;
  position: number;
  name: string;
  kind: EvaluationKind;
  role: EvaluationRole;
  weightPercent: number | null;

  maxScore: number | null;
  maxScoreSource: MaxScoreSource;
  maxConfidence: MaxConfidence;

  state: DistributionState;
  diagnostics: DistributionDiagnostics;

  /** 10 bins canónicos; null si el estado no muestra histograma. */
  bins10: number[] | null;
  meanPct: number | null;
  medianPct: number | null;
  deviationPct: number | null;
}

export interface BuildEvaluationDistributionsOptions {
  thresholds?: Partial<DistributionThresholds>;
  /** El rol viene de la capa de analytics; no se infiere por nombre. */
  roleByEvaluationId?: ReadonlyMap<string, EvaluationRole>;
}

interface ResolvedMax {
  maxScore: number | null;
  maxConfidence: MaxConfidence;
}

interface GradeCounts {
  numericScores: number[];
  labelCount: number;
  withdrawnCount: number;
  absentCount: number;
  notRecordedCount: number;
}

export function buildEvaluationDistributions(
  partial: PartialAnalysis,
  options: BuildEvaluationDistributionsOptions = {},
): EvaluationDistribution[] {
  const thresholds: DistributionThresholds = {
    ...DEFAULT_DISTRIBUTION_THRESHOLDS,
    ...options.thresholds,
  };

  return partial.evaluations.map((evaluation) =>
    buildOne(
      partial.students,
      evaluation,
      options.roleByEvaluationId?.get(evaluation.id) ?? 'instrument',
      thresholds,
    ),
  );
}

function buildOne(
  students: StudentPartialSummary[],
  evaluation: EvaluationSummary,
  role: EvaluationRole,
  thresholds: DistributionThresholds,
): EvaluationDistribution {
  const counts = countGrades(students, evaluation.position);
  const { maxScore, maxConfidence } = resolveMax(evaluation);
  const anomaliesAssessable =
    maxConfidence !== 'unknown' && maxScore !== null && maxScore > 0;

  const normalized: number[] = [];
  let anomalyCount = 0;

  if (anomaliesAssessable && maxScore !== null) {
    for (const score of counts.numericScores) {
      const pct = (score / maxScore) * 100;
      if (
        !Number.isFinite(pct) ||
        pct < -EPSILON ||
        pct > 100 + EPSILON
      ) {
        anomalyCount += 1;
      } else {
        normalized.push(pct);
      }
    }
  }

  const numericCount = counts.numericScores.length;
  const validCount = anomaliesAssessable ? normalized.length : 0;
  const missingCount = counts.absentCount + counts.notRecordedCount;
  const observedCount = students.length;
  const eligibleCount: number | null = null;
  const eligibilitySource: EligibilitySource = 'unknown';
  const coverage: number | null =
    eligibleCount === null ? null : validCount / eligibleCount;

  const allZero =
    numericCount > 0 &&
    anomalyCount === 0 &&
    counts.numericScores.every((score) => score === 0);
  const allEqual =
    numericCount > 0 &&
    anomalyCount === 0 &&
    counts.numericScores.every(
      (score) => score === counts.numericScores[0],
    );

  const canonicalBins = buildCanonicalBins(normalized);
  const maxShare =
    canonicalBins === null
      ? null
      : Math.max(...canonicalBins) / normalized.length;

  const sampleSufficient =
    validCount >= thresholds.minValidCount &&
    (coverage === null || coverage >= thresholds.minCoverage);

  const state = classifyState({
    role,
    numericCount,
    allZero,
    allEqual,
    maxConfidence,
    validCount,
    sampleSufficient,
    maxShare,
    concentrationShare: thresholds.concentrationShare,
  });

  const showHistogram =
    state === 'valid' || state === 'concentrated' || state === 'component';

  return {
    id: evaluation.id,
    position: evaluation.position,
    name: evaluation.name,
    kind: evaluation.kind,
    role,
    weightPercent: evaluation.weight_percent,
    maxScore,
    maxScoreSource: evaluation.max_score_source,
    maxConfidence,
    state,
    diagnostics: {
      observedCount,
      eligibleCount,
      eligibilitySource,
      numericCount,
      validCount,
      labelCount: counts.labelCount,
      withdrawnCount: counts.withdrawnCount,
      absentCount: counts.absentCount,
      notRecordedCount: counts.notRecordedCount,
      missingCount,
      anomalyCount,
      anomaliesAssessable,
      coverage,
      maxShare,
      allZero,
      allEqual,
      sampleSufficient,
    },
    bins10: showHistogram ? canonicalBins : null,
    meanPct: normalized.length > 0 ? mean(normalized) : null,
    medianPct: normalized.length > 0 ? median(normalized) : null,
    deviationPct: normalized.length > 0 ? stdDev(normalized) : null,
  };
}

interface ClassifyInput {
  role: EvaluationRole;
  numericCount: number;
  allZero: boolean;
  allEqual: boolean;
  maxConfidence: MaxConfidence;
  validCount: number;
  sampleSufficient: boolean;
  maxShare: number | null;
  concentrationShare: number;
}

function classifyState(input: ClassifyInput): DistributionState {
  if (input.role === 'component') return 'component';
  if (input.numericCount === 0) return 'no_numeric_data';
  if (input.allZero) return 'all_zero';
  if (input.allEqual) return 'single_value';
  if (input.maxConfidence === 'unknown') return 'max_unknown';
  if (input.validCount === 0) return 'insufficient';
  if (!input.sampleSufficient) return 'insufficient';
  if (
    input.maxShare !== null &&
    input.maxShare >= input.concentrationShare
  ) {
    return 'concentrated';
  }
  return 'valid';
}

function resolveMax(evaluation: EvaluationSummary): ResolvedMax {
  const rawMax = evaluation.max_score;

  if (
    rawMax === null ||
    !Number.isFinite(rawMax) ||
    rawMax <= 0 ||
    evaluation.max_score_source === 'unknown'
  ) {
    return { maxScore: null, maxConfidence: 'unknown' };
  }

  if (evaluation.max_score_source === 'observed') {
    return { maxScore: rawMax, maxConfidence: 'inferred' };
  }

  return { maxScore: rawMax, maxConfidence: 'known' };
}

function countGrades(
  students: StudentPartialSummary[],
  position: number,
): GradeCounts {
  const counts: GradeCounts = {
    numericScores: [],
    labelCount: 0,
    withdrawnCount: 0,
    absentCount: 0,
    notRecordedCount: 0,
  };

  for (const student of students) {
    const grade: GradeValue | undefined = student.grades[position];

    if (!grade) {
      counts.notRecordedCount += 1;
      continue;
    }

    switch (grade.status) {
      case 'numeric': {
        if (Number.isFinite(grade.value)) {
          counts.numericScores.push(grade.value);
        } else {
          counts.notRecordedCount += 1;
        }
        break;
      }
      case 'fraction': {
        if (Number.isFinite(grade.value.obtained)) {
          counts.numericScores.push(grade.value.obtained);
        } else {
          counts.notRecordedCount += 1;
        }
        break;
      }
      case 'label':
        counts.labelCount += 1;
        break;
      case 'withdrawn':
        counts.withdrawnCount += 1;
        break;
      case 'absent':
        counts.absentCount += 1;
        break;
      case 'not_recorded':
        counts.notRecordedCount += 1;
        break;
      default:
        counts.notRecordedCount += 1;
        break;
    }
  }

  return counts;
}

function buildCanonicalBins(normalized: number[]): number[] | null {
  if (normalized.length === 0) return null;

  const bins = Array<number>(CANONICAL_BIN_COUNT).fill(0);

  for (const pct of normalized) {
    const index = Math.min(
      CANONICAL_BIN_COUNT - 1,
      Math.max(0, Math.floor(pct / CANONICAL_BIN_WIDTH)),
    );
    bins[index] += 1;
  }

  return bins;
}
