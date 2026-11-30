import { Loader2, RefreshCw } from 'lucide-react';

import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { fmtDate } from '@/shared/lib/format';
import type { BackupInfo } from './contracts';
import type { RestoreStep } from './useSettingsData';

export function RestoreDialog({
  open,
  step,
  backupInfo,
  restoring,
  onClose,
  onConfirm,
  onRestart,
}: {
  open: boolean;
  step: RestoreStep;
  backupInfo: BackupInfo | null;
  restoring: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onRestart: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {step === 'confirm'
              ? 'Restaurar copia de seguridad'
              : 'Restauración preparada'}
          </DialogTitle>
          <DialogDescription>
            {step === 'confirm'
              ? 'Se reemplazarán las clases y asistencias actuales por las de esta copia. Antes se guardará un respaldo de la base actual.'
              : 'La copia se aplicará cuando reinicies PNA. La base actual quedará respaldada.'}
          </DialogDescription>
        </DialogHeader>

        {backupInfo && (
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Clases</span>
              <span className="font-semibold">{backupInfo.class_count}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Estudiantes</span>
              <span className="font-semibold">{backupInfo.student_count}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Creada</span>
              <span className="font-semibold">
                {fmtDate(backupInfo.modified_at)}
              </span>
            </div>
          </div>
        )}

        <DialogFooter>
          {step === 'confirm' ? (
            <>
              <Button variant="outline" onClick={onClose}>
                Cancelar
              </Button>
              <Button
                variant="destructive"
                onClick={onConfirm}
                disabled={restoring}
              >
                {restoring ? <Loader2 size={15} className="animate-spin" /> : null}
                Restaurar
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={onClose}>
                Más tarde
              </Button>
              <Button onClick={onRestart} className="gap-2">
                <RefreshCw size={15} /> Reiniciar ahora
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
