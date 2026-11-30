import type { AttendanceState } from '@/features/classes/contracts/attendance';
import type { ClassMetadata } from '@/features/classes/contracts/metadata';

export interface AttendanceSessionDto {
  id: number;
  date: string;
  label: string;
  position: number;
  held: boolean;
}

export interface AttendanceSheetStudent {
  enrollment_id: number;
  carnet: string;
  name: string;
  states: AttendanceState[];
}

export interface AttendanceSheet {
  partial_id: number;
  ordinal: number;
  metadata: ClassMetadata;
  sessions: AttendanceSessionDto[];
  students: AttendanceSheetStudent[];
}
