import { gradeValueScore, gradeValueText } from '@/features/classes/lib/format';
import type {
  EvaluationSummary,
  GradeValue,
  PartialAnalysis,
} from '@/features/classes/contracts/gradebook';
import type { EvaluationDistribution } from '@/features/classes/lib/evaluationDistribution';

export interface EvaluationRow {
  carnet: string;
  name: string;
  text: string;
  pct: number | null;
  aboveAverage: boolean;
  state: GradeValue['status'];
  label: string | null;
  anomaly: boolean;
}

export function buildRows(
  partial: PartialAnalysis,
  evaluation: Pick<EvaluationSummary, 'position'>,
  distribution: EvaluationDistribution,
): EvaluationRow[] {
  const max = distribution.maxScore;
  const meanPct = distribution.meanPct;
  const maxKnown =
    distribution.maxConfidence !== 'unknown' && max !== null && max > 0;

  const rows = partial.students.map((student) => {
    const grade = student.grades[evaluation.position];
    const score = gradeValueScore(grade);
    const pct =
      score !== null && maxKnown && max !== null ? (score / max) * 100 : null;
    const anomaly = pct !== null && (pct < 0 || pct > 100);

    return {
      carnet: student.carnet,
      name: student.name,
      text: gradeValueText(grade),
      pct,
      aboveAverage:
        pct !== null && !anomaly && meanPct !== null ? pct >= meanPct : false,
      state: grade?.status ?? 'not_recorded',
      label: grade?.status === 'label' ? grade.value : null,
      anomaly,
    };
  });

  return rows.sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1));
}
