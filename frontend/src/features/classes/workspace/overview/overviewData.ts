import {
  academicRiskForPhase,
  worstAttendanceRight,
  type AcademicRisk,
  type AttendanceRight,
} from '@/features/classes/lib/risk';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type {
  PartialAnalysis,
  StudentPartialSummary,
} from '@/features/classes/contracts/gradebook';

export const RISK_COLORS: Record<AcademicRisk, string> = {
  on_track: '#10b981',
  attention: '#f59e0b',
  at_risk: '#f97316',
  high_risk: '#f43f5e',
  no_data: '#94a3b8',
};

export const OUTCOME_COLORS: Record<'approved' | 'failed' | 'in_progress', string> = {
  approved: '#10b981',
  failed: '#f43f5e',
  in_progress: '#94a3b8',
};

export interface AttentionItem {
  carnet: string;
  name: string;
  academicRisk: AcademicRisk;
  academicDetail: string;
  attendanceRight: AttendanceRight;
  attendanceDetail: string;
}

export const RISK_ORDER: Record<AcademicRisk, number> = {
  high_risk: 0,
  at_risk: 1,
  attention: 2,
  no_data: 3,
  on_track: 4,
};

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

  const percentages = values.map((value) => (max > 0 ? (value / max) * 100 : 0));
  return ranges.map((range) => ({
    label: range.label,
    count: percentages.filter((value) => value >= range.min && value < range.max).length,
    range: range.label,
  }));
}

export function countAcademicRisks(
  students: StudentPartialSummary[],
  finalByCarnet: Map<string, number | null>,
  ordinal: 1 | 2,
): Record<AcademicRisk, number> {
  const counts: Record<AcademicRisk, number> = {
    on_track: 0,
    attention: 0,
    at_risk: 0,
    high_risk: 0,
    no_data: 0,
  };
  students.forEach((student) => {
    const partialPercent =
      student.status === 'InProgress' ? null : student.progress_pct;
    const risk = academicRiskForPhase(
      ordinal,
      partialPercent,
      finalByCarnet.get(student.carnet) ?? null,
    );
    counts[risk] += 1;
  });
  return counts;
}

export function attendanceRightForFinal(
  carnet: string,
  attendance: { p1: Map<string, number | null>; p2: Map<string, number | null> },
): AttendanceRight {
  return worstAttendanceRight([
    attendance.p1.get(carnet) ?? null,
    attendance.p2.get(carnet) ?? null,
  ]);
}

export function shortName(name: string): string {
  return name.length > 14 ? `${name.slice(0, 12)}…` : name;
}

export function partialNumber(
  course: CourseAnalysis,
  analysis: PartialAnalysis,
): string {
  if (course.partial1 === analysis) return '1';
  if (course.partial2 === analysis) return '2';
  return '?';
}
