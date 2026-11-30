import { AttendancePanel } from '@/features/classes/workspace/attendance/AttendancePanel';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';

export function AttendancePage() {
  const { classId, course, selectedPartial } = useClassData();
  if (!course) return null;

  return (
    <AttendancePanel
      classId={classId}
      course={course}
      partial={selectedPartial}
    />
  );
}
