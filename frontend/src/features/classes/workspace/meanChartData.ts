import type {
  DistributionState,
  EvaluationDistribution,
} from '@/features/classes/lib/evaluationDistribution';
import { compactEvaluationLabels } from '@/features/classes/lib/evaluationLabels';

export interface MeanChartDatum {
  id: string;
  label: string;
  mean: number;
  sd: number;
  /** Errores asimétricos recortados al rango 0–100. */
  errorRange: [number, number];
  row: EvaluationDistribution;
}

const CHARTABLE_STATES: DistributionState[] = [
  'valid',
  'concentrated',
  'single_value',
  'all_zero',
];

export function isMeanChartable(row: EvaluationDistribution): boolean {
  return row.meanPct !== null && CHARTABLE_STATES.includes(row.state);
}

export function buildMeanChartData(
  rows: EvaluationDistribution[],
  options: { provisional?: boolean } = {},
): MeanChartDatum[] {
  const chartable = rows
    .filter(isMeanChartable)
    .sort(
      (left, right) =>
        Number(left.kind === 'exam') - Number(right.kind === 'exam'),
    );
  const labels = compactEvaluationLabels(
    chartable.map((row) => row.name),
  );

  return chartable.map((row, index) => {
    const mean = row.meanPct ?? 0;
    const sd = row.deviationPct ?? 0;
    const lowError = Math.max(0, Math.min(sd, mean));
    const highError = Math.max(0, Math.min(sd, 100 - mean));
    const prefix = [
      options.provisional ? '* ' : '',
      row.state === 'all_zero' ? '⚠ ' : '',
    ].join('');

    return {
      id: row.id,
      label: `${prefix}${labels[index]}`,
      mean,
      sd,
      errorRange: [lowError, highError],
      row,
    };
  });
}
