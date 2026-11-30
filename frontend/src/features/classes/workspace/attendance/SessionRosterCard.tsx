import { Clock3 } from 'lucide-react';

import { Card, CardContent } from '@/shared/ui/card';
import type { AttendanceState } from '@/features/classes/contracts/attendance';
import type {
  StudentFilter,
  UnifiedSession,
  UnifiedStudent,
} from './attendanceStats';
import { SessionRosterFilters } from './SessionRosterFilters';
import { SessionRosterHeader } from './SessionRosterHeader';
import { SessionRosterList } from './SessionRosterList';
import type { SelectedStudent } from './sessionRosterTypes';

interface SessionRosterCardProps {
  classId: string;
  partial: 1 | 2;
  selectedSession: UnifiedSession;
  sessionsCount: number;
  selectedSessionIndex: number;
  canEdit: boolean;
  saving: boolean;
  absentees: SelectedStudent[];
  selectedStudents: SelectedStudent[];
  visibleStudents: SelectedStudent[];
  studentFilter: StudentFilter;
  highlight: string | null;
  onSelectSession: (index: number) => void;
  onRemoveSession: (session: UnifiedSession) => void;
  onSetState: (
    student: UnifiedStudent & { state: AttendanceState },
    state: 'present' | 'absent' | 'justified' | 'not_recorded',
  ) => void;
  onFilterChange: (filter: StudentFilter) => void;
  onHighlight: (carnet: string) => void;
}

export function SessionRosterCard({
  classId,
  partial,
  selectedSession,
  sessionsCount,
  selectedSessionIndex,
  canEdit,
  saving,
  absentees,
  selectedStudents,
  visibleStudents,
  studentFilter,
  highlight,
  onSelectSession,
  onRemoveSession,
  onSetState,
  onFilterChange,
  onHighlight,
}: SessionRosterCardProps) {
  return (
    <Card>
      <SessionRosterHeader
        selectedSession={selectedSession}
        sessionsCount={sessionsCount}
        selectedSessionIndex={selectedSessionIndex}
        canEdit={canEdit}
        saving={saving}
        onSelectSession={onSelectSession}
        onRemoveSession={onRemoveSession}
      />
      <CardContent className="space-y-4">
        <SessionRosterFilters
          classId={classId}
          partial={partial}
          absentees={absentees}
          selectedStudents={selectedStudents}
          studentFilter={studentFilter}
          onFilterChange={onFilterChange}
          onHighlight={onHighlight}
        />
        <SessionRosterList
          classId={classId}
          partial={partial}
          selectedSession={selectedSession}
          canEdit={canEdit}
          saving={saving}
          absentees={absentees}
          selectedStudents={selectedStudents}
          visibleStudents={visibleStudents}
          studentFilter={studentFilter}
          highlight={highlight}
          onSetState={onSetState}
          onFilterChange={onFilterChange}
        />
      </CardContent>
    </Card>
  );
}

export function EmptySessionCard() {
  return (
    <Card className="border-dashed">
      <CardContent className="py-16 text-center">
        <Clock3 className="mx-auto text-slate-300" size={28} />
        <h3 className="mt-3 text-base font-bold text-slate-800">
          Selecciona una sesión
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Aquí podrás pasar lista y revisar los ausentes.
        </p>
      </CardContent>
    </Card>
  );
}
