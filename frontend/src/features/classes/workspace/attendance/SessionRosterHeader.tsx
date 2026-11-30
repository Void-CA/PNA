import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';

import { Button } from '@/shared/ui/button';
import { CardHeader, CardTitle } from '@/shared/ui/card';
import type { UnifiedSession } from './attendanceStats';

export function SessionRosterHeader({
  selectedSession,
  sessionsCount,
  selectedSessionIndex,
  canEdit,
  saving,
  onSelectSession,
  onRemoveSession,
}: {
  selectedSession: UnifiedSession;
  sessionsCount: number;
  selectedSessionIndex: number;
  canEdit: boolean;
  saving: boolean;
  onSelectSession: (index: number) => void;
  onRemoveSession: (session: UnifiedSession) => void;
}) {
  return (
    <CardHeader>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>{selectedSession.label}</CardTitle>
          <p className="text-xs text-slate-500">
            {selectedSession.date ?? 'Sin fecha'} ·{' '}
            {selectedSession.held ? 'Sesión realizada' : 'Sesión pendiente'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              disabled={selectedSessionIndex <= 0}
              onClick={() => onSelectSession(selectedSessionIndex - 1)}
              title="Sesión anterior"
            >
              <ChevronLeft size={15} />
            </Button>
            <span className="text-[11px] font-semibold text-slate-400">
              {selectedSessionIndex + 1} / {sessionsCount}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              disabled={selectedSessionIndex >= sessionsCount - 1}
              onClick={() => onSelectSession(selectedSessionIndex + 1)}
              title="Sesión siguiente"
            >
              <ChevronRight size={15} />
            </Button>
          </div>
          {canEdit && selectedSession.id && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onRemoveSession(selectedSession)}
              disabled={saving}
              className="gap-1 text-rose-700 hover:text-rose-800"
            >
              <Trash2 size={13} /> Eliminar
            </Button>
          )}
        </div>
      </div>
    </CardHeader>
  );
}
