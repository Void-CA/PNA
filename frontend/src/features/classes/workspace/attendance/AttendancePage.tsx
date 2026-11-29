import { AttendancePanel } from '@/features/classes/workspace/attendance/AttendancePanel';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';

export function AttendancePage() {
  const { course, selectedPartial, detail, isQuick, reload } = useClassData();
  if (!course) return null;

  return (
    <AttendancePanel
      course={course}
      partial={selectedPartial}
      partials={detail?.partials ?? []}
      editable={!isQuick}
      onChanged={() => {
        void reload(true);
      }}
    />
  );
}
