import type { AttendanceState } from '@/features/classes/contracts/attendance';
import type { StudentStat } from './attendanceStats';

export type SelectedStudent = StudentStat & { state: AttendanceState };
