import type { AttendanceState } from '@/features/classes/contracts/attendance';
import {
  bulkSetAttendance,
  createAttendanceSession,
  deleteAttendanceSession,
  setAttendance,
} from './api';
import {
  nextState,
  sessionLabel,
  type UnifiedSession,
  type UnifiedStudent,
} from './attendanceStats';
import type { AttendanceSheet } from './contracts';

export function useAttendanceActions({
  partialId,
  canEdit,
  selectedSessionId,
  newDate,
  run,
}: {
  partialId: number | null;
  canEdit: boolean;
  selectedSessionId: number | null;
  newDate: string;
  run: (action: () => Promise<AttendanceSheet>) => Promise<void>;
}) {
  const cycle = async (
    session: UnifiedSession,
    student: UnifiedStudent,
    index: number,
  ) => {
    if (!canEdit || !partialId || !session.id || !student.enrollmentId) return;
    await run(() =>
      setAttendance(
        partialId,
        session.id!,
        student.enrollmentId!,
        nextState(student.states[index]),
      ),
    );
  };

  const setStudentState = async (
    student: UnifiedStudent & { state: AttendanceState },
    state: 'present' | 'absent' | 'justified' | 'not_recorded',
  ) => {
    if (!canEdit || !partialId || !selectedSessionId || !student.enrollmentId) return;
    await run(() =>
      setAttendance(
        partialId,
        selectedSessionId,
        student.enrollmentId!,
        state,
      ),
    );
  };

  const bulk = async (session: UnifiedSession, state: 'present' | 'absent') => {
    if (!canEdit || !partialId || !session.id) return;
    await run(() => bulkSetAttendance(partialId, session.id!, state));
  };

  const addSession = async () => {
    if (!canEdit || !partialId || !newDate) return;
    await run(() =>
      createAttendanceSession(partialId, newDate, sessionLabel(newDate)),
    );
  };

  const removeSession = async (session: UnifiedSession) => {
    if (!canEdit || !session.id) return;
    if (!window.confirm(`¿Eliminar la sesión ${session.label}?`)) return;
    await run(() => deleteAttendanceSession(session.id!));
  };

  return { cycle, setStudentState, bulk, addSession, removeSession };
}
