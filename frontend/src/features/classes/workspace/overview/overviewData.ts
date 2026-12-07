import { partialLabel } from '@/features/classes/lib/format';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type {
  AttendanceRight,
  CourseOutcome,
} from '@/features/classes/lib/risk';
import type { ProjectionStatus } from '@/features/classes/contracts/analytics';
import { mean, minMax } from '@/shared/lib/metrics';

export const OUTCOME_COLORS: Record<'approved' | 'failed' | 'in_progress', string> = {
  approved: '#10b981',
  failed: '#f43f5e',
  in_progress: '#94a3b8',
};

export interface AttentionItem {
  carnet: string;
  name: string;
  academicDetail: string;
  outcome?: CourseOutcome;
  projectionStatus?: ProjectionStatus;
  projectionLabel?: string;
  attendanceRight: AttendanceRight;
  attendanceDetail: string;
}

export interface FinalComparisonEntry {
  name: string;
  partial: 1 | 2 | 'final';
  min: number | null;
  average: number | null;
  max: number | null;
  count: number;
}

function summarize(
  values: number[],
): Omit<FinalComparisonEntry, 'name' | 'partial'> {
  if (values.length === 0) {
    return { min: null, average: null, max: null, count: 0 };
  }

  const bounds = minMax(values);
  return {
    min: bounds?.min ?? null,
    average: mean(values),
    max: bounds?.max ?? null,
    count: values.length,
  };
}

/**
 * Distribución de notas por parcial para la comparativa final. Solo considera
 * estudiantes con nota aplicada; el final usa los estudiantes con nota final.
 */
export function buildFinalComparison(
  course: CourseAnalysis,
): FinalComparisonEntry[] {
  const first = summarize(
    (course.partial1?.students ?? [])
      .filter((student) => !student.in_progress)
      .map((student) => student.np),
  );
  const second = summarize(
    (course.partial2?.students ?? [])
      .filter((student) => !student.in_progress)
      .map((student) => student.np),
  );
  const final = summarize(
    course.students
      .map((student) => student.final_grade)
      .filter((value): value is number => value !== null),
  );

  return [
    { name: partialLabel(1), partial: 1, ...first },
    { name: partialLabel(2), partial: 2, ...second },
    { name: 'Final', partial: 'final', ...final },
  ];
}

export function bucketize(
  values: number[],
  max: number,
): { label: string; count: number; range: string }[] {
  const ranges = [
    { label: '0-50', min: 0, max: 50 },
    { label: '50-60', min: 50, max: 60 },
    { label: '60-70', min: 60, max: 70 },
    { label: '70-80', min: 70, max: 80 },
    { label: '80-90', min: 80, max: 90 },
    { label: '90-100', min: 90, max: 100.0001 },
  ];

  const normalized = values.map((value) => (max > 0 ? (value / max) * 100 : 0));
  return ranges.map((range) => ({
    label: range.label,
    count: normalized.filter((value) => value >= range.min && value < range.max).length,
    range: range.label,
  }));
}
