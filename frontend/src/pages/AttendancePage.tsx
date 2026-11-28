import { AttendancePanel } from '../components/views/AttendancePanel';
import { useClassData } from './ClassDataContext';

export function AttendancePage() {
  const { course, selectedPartial, detail, isQuick, reload } = useClassData();
  if (!course) return null;

  return (
    <AttendancePanel
      course={course}
      partial={selectedPartial}
      partials={detail?.partials ?? []}
      editable={!isQuick}
      onChanged={reload}
    />
  );
}
