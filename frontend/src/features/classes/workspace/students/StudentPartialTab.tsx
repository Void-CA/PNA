import { partialLabel } from '@/features/classes/lib/format';
import { StudentAttendanceCard, StudentGradesCard } from './StudentCards';
import { StudentDataEmpty } from './StudentDataEmpty';
import { StudentPartialHero } from './StudentPartialHero';
import { StudentProgressCard } from './StudentProgressCard';
import type { PartialOrdinal, StudentPartialView } from './studentPartial';
import type { StudentPageData } from './useStudentPageData';

function gradesDescription(view: StudentPartialView): string {
  if (view.partial && !view.student) {
    return 'El estudiante no aparece en la planilla de notas de este parcial.';
  }
  return 'No hay notas importadas para este parcial.';
}

function attendanceDescription(view: StudentPartialView): string {
  if (view.attendance && !view.attendanceStudent) {
    return 'El estudiante no aparece en la planilla de asistencia de este parcial.';
  }
  return 'No hay asistencia importada para este parcial.';
}

function emptyPartialDescription(view: StudentPartialView): string {
  if (!view.partial && !view.attendance) {
    return 'Todavía no hay notas ni asistencia de este parcial. Importá los archivos para completar la ficha.';
  }
  if (
    view.partial &&
    !view.student &&
    view.attendance &&
    !view.attendanceStudent
  ) {
    return 'El estudiante no aparece en las planillas de notas ni de asistencia de este parcial.';
  }
  if (view.partial && !view.student) {
    return 'El estudiante no aparece en la planilla de notas de este parcial y tampoco hay asistencia registrada.';
  }
  return 'El estudiante no aparece en la planilla de asistencia de este parcial y no hay notas registradas.';
}

export function StudentPartialTab({
  data,
  classId,
  ordinal,
}: {
  data: StudentPageData;
  classId: string;
  ordinal: PartialOrdinal;
}) {
  const view = ordinal === 1 ? data.partial1 : data.partial2;
  const label = partialLabel(ordinal);

  if (!view.hasGrades && !view.hasAttendance) {
    return (
      <>
        <StudentPartialHero data={data} ordinal={ordinal} />
        <StudentDataEmpty
          classId={classId}
          ordinal={ordinal}
          title={`${label} sin datos`}
          description={emptyPartialDescription(view)}
        />
      </>
    );
  }

  return (
    <>
      <StudentPartialHero data={data} ordinal={ordinal} />

      {view.hasStudentScores && (
        <StudentProgressCard
          data={ordinal === 1 ? data.progress1 : data.progress2}
          ordinal={ordinal}
        />
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          {view.hasGrades ? (
            <StudentGradesCard
              classId={classId}
              ordinal={ordinal}
              title={label}
              partial={view.partial}
              student={view.student}
              info={view.info}
              analytics={view.analytics}
            />
          ) : (
            <StudentDataEmpty
              compact
              classId={classId}
              ordinal={ordinal}
              title={`Sin notas · ${label}`}
              description={gradesDescription(view)}
            />
          )}
        </div>

        <div className="space-y-5">
          {view.hasAttendance ? (
            <StudentAttendanceCard
              title={`Asistencia · ${label.toLowerCase()}`}
              analysis={view.attendance}
              student={view.attendanceStudent}
            />
          ) : (
            <StudentDataEmpty
              compact
              classId={classId}
              ordinal={ordinal}
              title={`Sin asistencia · ${label}`}
              description={attendanceDescription(view)}
            />
          )}
        </div>
      </div>
    </>
  );
}
