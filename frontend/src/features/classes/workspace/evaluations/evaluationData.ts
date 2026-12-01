import { gradeValueScore, gradeValueText } from '@/features/classes/lib/format';
import type {
  EvaluationSummary,
  PartialAnalysis,
} from '@/features/classes/contracts/gradebook';

export interface EvaluationRow {
  carnet: string;
  name: string;
  text: string;
  pct: number | null;
  aboveAverage: boolean;
}

export function buildRows(
  partial: PartialAnalysis,
  evaluation: Pick<EvaluationSummary, 'position' | 'max_score' | 'average'>,
): EvaluationRow[] {
  const rows = partial.students.map((student) => {
    const grade = student.grades[evaluation.position];
    const score = gradeValueScore(grade);
    const max = evaluation.max_score ?? 100;
    const pct = score !== null && max > 0 ? (score / max) * 100 : null;
    const averagePct =
      evaluation.average !== null && max > 0
        ? (evaluation.average / max) * 100
        : null;
    return {
      carnet: student.carnet,
      name: student.name,
      text: gradeValueText(grade),
      pct,
      aboveAverage:
        pct !== null && averagePct !== null ? pct >= averagePct : false,
    };
  });

  return rows.sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1));
}

export function buildDistribution(scores: number[]) {
  const ranges = [
    { label: '0-10%', min: 0, max: 10 },
    { label: '10-20%', min: 10, max: 20 },
    { label: '20-30%', min: 20, max: 30 },
    { label: '30-40%', min: 30, max: 40 },
    { label: '40-50%', min: 40, max: 50 },
    { label: '50-60%', min: 50, max: 60 },
    { label: '60-70%', min: 60, max: 70 },
    { label: '70-80%', min: 70, max: 80 },
    { label: '80-90%', min: 80, max: 90 },
    { label: '90-100%', min: 90, max: 100.0001 },
  ];
  return ranges.map((range) => ({
    label: range.label,
    count: scores.filter((value) => value >= range.min && value < range.max).length,
  }));
}
