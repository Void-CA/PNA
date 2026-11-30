import { useEffect, useState } from 'react';

import { ATTENDANCE_MIN_PCT } from '@/features/classes/lib/risk';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialSelection } from '../../contracts/selection';
import { EmptyParcialAttendance, NoAttendanceData } from './AttendanceEmpty';
import { AttendanceHeader } from './AttendanceHeader';
import { AttendanceKpiGrid } from './AttendanceKpiGrid';
import { MatrixView } from './MatrixView';
import { SessionListCard } from './SessionListCard';
import { EmptySessionCard, SessionRosterCard } from './SessionRosterCard';
import { useAttendanceView } from './useAttendanceView';

interface AttendancePanelProps {
  classId: string;
  course: CourseAnalysis;
  partial: PartialSelection;
}

export function AttendancePanel({
  classId,
  course,
  partial,
}: AttendancePanelProps) {
  const firstAvailable: 1 | 2 =
    partial === 2
      ? 2
      : partial === 1
        ? 1
        : course.attendance1
          ? 1
          : 2;
  const [viewOrdinal, setViewOrdinal] = useState<1 | 2>(firstAvailable);

  useEffect(() => {
    if (partial !== 'final') {
      setViewOrdinal(partial);
    }
  }, [partial]);

  const ordinal: 1 | 2 = partial === 'final' ? viewOrdinal : partial;
  const analysis = ordinal === 1 ? course.attendance1 : course.attendance2;
  const viewState = useAttendanceView(analysis, ordinal);

  if (!course.attendance1 && !course.attendance2) {
    return <NoAttendanceData />;
  }

  const withoutRight = viewState.studentStats.filter(
    (student) => student.pct !== null && student.pct < ATTENDANCE_MIN_PCT,
  ).length;

  return (
    <div className="space-y-6">
      <AttendanceHeader
        partial={partial}
        ordinal={ordinal}
        onOrdinalChange={setViewOrdinal}
        view={viewState.view}
        onViewChange={viewState.setView}
        sessionCount={analysis?.sessions.length ?? 0}
        studentCount={analysis?.students.length ?? 0}
        heldSessions={viewState.heldSessions}
      />

      <AttendanceKpiGrid
        classId={classId}
        ordinal={ordinal}
        overallPct={viewState.overallPct}
        heldSessions={viewState.heldSessions}
        sessionCount={analysis?.sessions.length ?? 0}
        studentCount={analysis?.students.length ?? 0}
        withoutRight={withoutRight}
      />

      {!analysis ? (
        <EmptyParcialAttendance ordinal={ordinal} />
      ) : viewState.view === 'matrix' ? (
        <MatrixView
          classId={classId}
          partial={ordinal}
          sessions={viewState.unifiedSessions}
          sessionStats={viewState.sessionStats}
          students={viewState.studentStats}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          <SessionListCard
            sessions={viewState.unifiedSessions}
            sessionStats={viewState.sessionStats}
            selectedSessionIndex={viewState.selectedSessionIndex}
            selectorView={viewState.selectorView}
            onSelectorViewChange={viewState.setSelectorView}
            monthKey={viewState.calendarMonthKey}
            months={viewState.availableMonths}
            cells={viewState.calendarCells}
            sessionsByDate={viewState.sessionsByDate}
            undated={viewState.undatedSessions}
            onSelect={viewState.selectSession}
            onMonthChange={viewState.setCalendarMonthKey}
          />

          <div className="lg:col-span-2">
            {viewState.selectedSession ? (
              <SessionRosterCard
                classId={classId}
                partial={ordinal}
                selectedSession={viewState.selectedSession}
                sessionsCount={viewState.unifiedSessions.length}
                selectedSessionIndex={viewState.selectedSessionIndex}
                absentees={viewState.absentees}
                selectedStudents={viewState.selectedStudents}
                visibleStudents={viewState.visibleStudents}
                studentFilter={viewState.studentFilter}
                highlight={viewState.highlight}
                onSelectSession={viewState.selectSession}
                onFilterChange={viewState.setStudentFilter}
                onHighlight={viewState.setHighlight}
              />
            ) : (
              <EmptySessionCard />
            )}
          </div>
        </div>
      )}

      <div className="text-xs text-slate-500">
        Nota: el derecho a examen se conserva con {ATTENDANCE_MIN_PCT}% o más de
        asistencia en cada parcial. El cálculo usa presentes sobre sesiones
        registradas; la justificación no suma como presente.
      </div>
    </div>
  );
}
