import { useLocation, useNavigate } from 'react-router-dom';

import { StudentsPanel } from '@/features/classes/workspace/students/StudentsPanel';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';

export function StudentsPage() {
  const { course, classId, selectedPartial } = useClassData();
  const navigate = useNavigate();
  const location = useLocation();
  if (!course) return null;

  return (
    <StudentsPanel
      course={course}
      partial={selectedPartial}
      onSelect={(carnet) =>
        navigate(`/classes/${classId}/students/${encodeURIComponent(carnet)}${location.search}`)
      }
    />
  );
}
