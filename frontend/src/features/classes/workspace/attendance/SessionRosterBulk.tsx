import { Check, Loader2, X } from 'lucide-react';

import { Button } from '@/shared/ui/button';
import type { SessionStat, UnifiedSession } from './attendanceStats';
import { MiniStat } from './AttendanceUi';

export function SessionRosterBulk({
  selectedSession,
  selectedStats,
  canEdit,
  saving,
  onBulk,
}: {
  selectedSession: UnifiedSession;
  selectedStats: SessionStat | null;
  canEdit: boolean;
  saving: boolean;
  onBulk: (session: UnifiedSession, state: 'present' | 'absent') => void;
}) {
  return (
    <>
      {selectedStats && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <MiniStat
            label="Presentes"
            value={selectedStats.present}
            tone="emerald"
          />
          <MiniStat label="Ausentes" value={selectedStats.absent} tone="rose" />
          <MiniStat
            label="Justificados"
            value={selectedStats.justified}
            tone="amber"
          />
          <MiniStat
            label="Sin registrar"
            value={selectedStats.notRecorded}
            tone="slate"
          />
        </div>
      )}

      {canEdit && selectedSession.id && (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() => onBulk(selectedSession, 'present')}
            disabled={saving}
            className="gap-1 bg-emerald-600 hover:bg-emerald-500"
          >
            <Check size={13} /> Todos presentes
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onBulk(selectedSession, 'absent')}
            disabled={saving}
            className="gap-1 text-rose-700"
          >
            <X size={13} /> Todos ausentes
          </Button>
          {saving && (
            <span className="flex items-center gap-1 text-xs text-slate-500">
              <Loader2 size={12} className="animate-spin" /> Guardando
            </span>
          )}
        </div>
      )}
    </>
  );
}
