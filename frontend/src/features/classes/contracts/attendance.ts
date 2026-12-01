import type { AttendanceRight } from '@/features/classes/lib/risk';

import type { ClassMetadata, ParseWarning } from './metadata';

export type AttendanceState =
  | 'present'
  | 'absent'
  | 'justified'
  | 'not_recorded'
  | { other: string };

export interface AttendanceStudentSummary {
  carnet: string;
  name: string;
  program: string | null;
  present: number;
  absent: number;
  justified: number;
  other: number;
  not_recorded: number;
  total_sessions: number;
  pct: number | null;
  official_pct: number | null;
  right: AttendanceRight;
  states: AttendanceState[];
}

export interface AttendanceSessionSummary {
  label: string;
  date: string | null;
  position: number;
  present: number;
  absent: number;
  justified: number;
  other: number;
  not_recorded: number;
  held: boolean;
}

export interface AttendanceClassSummary {
  student_count: number;
  session_count: number;
  held_sessions: number;
  overall_pct: number | null;
  at_risk_count: number;
  lost_right_count: number;
}

export interface AttendanceAnalysis {
  metadata: ClassMetadata;
  sessions: AttendanceSessionSummary[];
  students: AttendanceStudentSummary[];
  class: AttendanceClassSummary;
  warnings: ParseWarning[];
}
