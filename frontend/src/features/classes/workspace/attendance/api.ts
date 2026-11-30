import { call } from '@/shared/api/invoke';

import type { AttendanceSheet } from './contracts';

export function getAttendanceSheet(partialId: number): Promise<AttendanceSheet> {
  return call<AttendanceSheet>('get_attendance_sheet', { partial_id: partialId });
}

export function setAttendance(
  partialId: number,
  sessionId: number,
  enrollmentId: number,
  attendanceState: string,
): Promise<AttendanceSheet> {
  return call<AttendanceSheet>('set_attendance', {
    partial_id: partialId,
    session_id: sessionId,
    enrollment_id: enrollmentId,
    attendance_state: attendanceState,
  });
}

export function bulkSetAttendance(
  partialId: number,
  sessionId: number,
  attendanceState: string,
): Promise<AttendanceSheet> {
  return call<AttendanceSheet>('bulk_set_attendance', {
    partial_id: partialId,
    session_id: sessionId,
    attendance_state: attendanceState,
  });
}

export function createAttendanceSession(
  partialId: number,
  date: string,
  label?: string,
): Promise<AttendanceSheet> {
  return call<AttendanceSheet>('create_attendance_session', {
    partial_id: partialId,
    date,
    label: label ?? null,
  });
}

export function updateAttendanceSession(
  sessionId: number,
  date: string,
  label?: string,
): Promise<AttendanceSheet> {
  return call<AttendanceSheet>('update_attendance_session', {
    session_id: sessionId,
    date,
    label: label ?? null,
  });
}

export function deleteAttendanceSession(sessionId: number): Promise<AttendanceSheet> {
  return call<AttendanceSheet>('delete_attendance_session', {
    session_id: sessionId,
  });
}
