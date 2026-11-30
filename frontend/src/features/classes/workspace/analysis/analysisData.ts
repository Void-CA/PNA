import { mean } from '@/shared/lib/metrics';
import { gradeValueScore } from '@/features/classes/lib/format';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialAnalysis } from '@/features/classes/contracts/gradebook';

export interface AttendancePair {
  x: number;
  y: number;
  name: string;
  carnet: string;
}

export interface EvaluationAnalysisRow {
  id: string;
  name: string;
  pairs: { x: number; y: number }[];
  difficulty: number | null;
  passRate: number | null;
  delivery: number | null;
}

export function buildAttendancePairs(course: CourseAnalysis): AttendancePair[] {
  return course.students
    .filter(
      (student) =>
        student.final_grade !== null && student.attendance_pct !== null,
    )
    .map((student) => ({
      x: student.attendance_pct as number,
      y: student.final_grade as number,
      name: student.name,
      carnet: student.carnet,
    }));
}

export function buildEvaluationRows(
  partial: PartialAnalysis,
): EvaluationAnalysisRow[] {
  return partial.evaluations
    .filter((evaluation) => evaluation.applied)
    .map((evaluation) => {
      const max = evaluation.max_score ?? 100;
      const pairs: { x: number; y: number }[] = [];
      let evaluated = 0;
      let passed = 0;
      for (const student of partial.students) {
        const score = gradeValueScore(student.grades[evaluation.position]);
        if (score === null) continue;
        evaluated += 1;
        if (max > 0 && (score / max) * 100 >= 60) passed += 1;
        if (student.np > 0) {
          pairs.push({ x: score, y: student.np });
        }
      }
      return {
        id: evaluation.id,
        name: evaluation.name,
        pairs,
        difficulty:
          evaluation.average !== null && max > 0
            ? (evaluation.average / max) * 100
            : null,
        passRate: evaluated > 0 ? (passed / evaluated) * 100 : null,
        delivery:
          partial.students.length > 0
            ? (evaluated / partial.students.length) * 100
            : null,
      };
    });
}

export function buildDeltaStats(course: CourseAnalysis) {
  const deltas = course.students
    .filter((student) => student.np1 !== null && student.np2 !== null)
    .map((student) => (student.np2 as number) - (student.np1 as number));

  return {
    deltas,
    improved: deltas.filter((value) => value > 0).length,
    same: deltas.filter((value) => value === 0).length,
    dropped: deltas.filter((value) => value < 0).length,
    averageDelta: mean(deltas),
  };
}

export function shortName(name: string): string {
  return name.length > 13 ? `${name.slice(0, 11)}…` : name;
}
