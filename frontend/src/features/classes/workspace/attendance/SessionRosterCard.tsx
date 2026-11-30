import { Clock3 } from 'lucide-react';

import { Card, CardContent } from '@/shared/ui/card';
import type {
  StudentFilter,
  UnifiedSession,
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
  absentees: SelectedStudent[];
  selectedStudents: SelectedStudent[];
  visibleStudents: SelectedStudent[];
  studentFilter: StudentFilter;
  highlight: string | null;
  onSelectSession: (index: number) => void;
  onFilterChange: (filter: StudentFilter) => void;
  onHighlight: (carnet: string) => void;
}

export function SessionRosterCard({
  classId,
  partial,
  selectedSession,
  sessionsCount,
  selectedSessionIndex,
  absentees,
  selectedStudents,
  visibleStudents,
  studentFilter,
  highlight,
  onSelectSession,
  onFilterChange,
  onHighlight,
}: SessionRosterCardProps) {
  return (
    <Card>
      <SessionRosterHeader
        selectedSession={selectedSession}
        sessionsCount={sessionsCount}
        selectedSessionIndex={selectedSessionIndex}
        onSelectSession={onSelectSession}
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
          absentees={absentees}
          selectedStudents={selectedStudents}
          visibleStudents={visibleStudents}
          studentFilter={studentFilter}
          highlight={highlight}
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
          Aquí podrás revisar la asistencia importada y los ausentes.
        </p>
      </CardContent>
    </Card>
  );
}
