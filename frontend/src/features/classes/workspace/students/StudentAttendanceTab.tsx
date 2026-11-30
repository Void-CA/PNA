import { Alert } from '@/shared/ui/alert';
import { partialLabel } from '@/features/classes/lib/format';
import { ATTENDANCE_MIN_PCT } from '@/features/classes/lib/risk';
import { StudentAttendanceCard } from './StudentCards';
import type { StudentPageData } from './useStudentPageData';

export function StudentAttendanceTab({ data }: { data: StudentPageData }) {
  const { course, attendance1, attendance2 } = data;

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <StudentAttendanceCard
          title={`Asistencia · ${partialLabel(1).toLowerCase()}`}
          analysis={course.attendance1}
          student={attendance1}
        />
        <StudentAttendanceCard
          title={`Asistencia · ${partialLabel(2).toLowerCase()}`}
          analysis={course.attendance2}
          student={attendance2}
        />
      </div>
      <Alert tone="info" compact>
        El derecho a examen se evalúa por separado del riesgo académico. La asistencia
        mínima es {ATTENDANCE_MIN_PCT}% en cada parcial; las ausencias justificadas no
        cuentan como presentes.
      </Alert>
    </>
  );
}
