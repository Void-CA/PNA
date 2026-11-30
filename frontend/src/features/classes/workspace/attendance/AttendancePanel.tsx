import { Loader2 } from 'lucide-react';

import { Alert } from '@/shared/ui/alert';
import { ATTENDANCE_MIN_PCT } from '@/features/classes/lib/risk';
import type { PartialInfo } from '@/features/classes/contracts/class';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialSelection } from '../../contracts/selection';
import { EmptyParcialAttendance, NoAttendanceData } from './AttendanceEmpty';
import { AttendanceHeader } from './AttendanceHeader';
import { AttendanceKpiGrid } from './AttendanceKpiGrid';
import { MatrixView } from './MatrixView';
import { SessionListCard } from './SessionListCard';
import { EmptySessionCard, SessionRosterCard } from './SessionRosterCard';
import { useAttendanceActions } from './useAttendanceActions';
import { useAttendanceSheet } from './useAttendanceSheet';
import { useAttendanceView } from './useAttendanceView';

interface AttendancePanelProps {
  classId: string;
  course: CourseAnalysis;
  partial: PartialSelection;
  partials: PartialInfo[];
  editable: boolean;
  onChanged?: () => void;
}

export function AttendancePanel({
  classId,
  course,
  partial,
  partials,
  editable,
  onChanged,
}: AttendancePanelProps) {
  const sheetState = useAttendanceSheet({
    course,
    partial,
    partials,
    editable,
    onChanged,
  });
  const viewState = useAttendanceView(sheetState.unified, sheetState.ordinal);
  const actions = useAttendanceActions({
    partialId: sheetState.partialId,
    canEdit: sheetState.canEdit,
    selectedSessionId: viewState.selectedSession?.id ?? null,
    newDate: sheetState.newDate,
    run: sheetState.run,
  });

  if (!course.attendance1 && !course.attendance2 && !sheetState.sheet) {
    return <NoAttendanceData />;
  }

  const withoutRight = viewState.studentStats.filter(
    (student) => student.pct !== null && student.pct < ATTENDANCE_MIN_PCT,
  ).length;

  return (
    <div className="space-y-6">
      <AttendanceHeader
        partial={partial}
        ordinal={sheetState.ordinal}
        onOrdinalChange={sheetState.setViewOrdinal}
        view={viewState.view}
        onViewChange={viewState.setView}
        canEdit={sheetState.canEdit}
        newDate={sheetState.newDate}
        onNewDateChange={sheetState.setNewDate}
        onAddSession={actions.addSession}
        saving={sheetState.saving}
        sessionCount={sheetState.unified.sessions.length}
        studentCount={sheetState.unified.students.length}
        heldSessions={viewState.heldSessions}
      />

      {sheetState.error && <Alert tone="error">{sheetState.error}</Alert>}

      <AttendanceKpiGrid
        classId={classId}
        ordinal={sheetState.ordinal}
        overallPct={viewState.overallPct}
        heldSessions={viewState.heldSessions}
        sessionCount={sheetState.unified.sessions.length}
        studentCount={sheetState.unified.students.length}
        withoutRight={withoutRight}
      />

      {sheetState.loading && (
        <div className="text-xs text-slate-500 flex items-center gap-2">
          <Loader2 size={13} className="animate-spin" /> Cargando hoja editable...
        </div>
      )}

      {!sheetState.analysis && !sheetState.sheet ? (
        <EmptyParcialAttendance ordinal={sheetState.ordinal} />
      ) : viewState.view === 'matrix' ? (
        <MatrixView
          classId={classId}
          partial={sheetState.ordinal}
          sessions={sheetState.unified.sessions}
          sessionStats={viewState.sessionStats}
          students={viewState.studentStats}
          canEdit={sheetState.canEdit}
          saving={sheetState.saving}
          onCycle={actions.cycle}
          onBulk={actions.bulk}
          onRemoveSession={actions.removeSession}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          <SessionListCard
            sessions={sheetState.unified.sessions}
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
                partial={sheetState.ordinal}
                selectedSession={viewState.selectedSession}
                sessionsCount={sheetState.unified.sessions.length}
                selectedSessionIndex={viewState.selectedSessionIndex}
                selectedStats={viewState.selectedStats}
                canEdit={sheetState.canEdit}
                saving={sheetState.saving}
                absentees={viewState.absentees}
                selectedStudents={viewState.selectedStudents}
                visibleStudents={viewState.visibleStudents}
                studentFilter={viewState.studentFilter}
                highlight={viewState.highlight}
                onSelectSession={viewState.selectSession}
                onRemoveSession={actions.removeSession}
                onBulk={actions.bulk}
                onSetState={actions.setStudentState}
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
