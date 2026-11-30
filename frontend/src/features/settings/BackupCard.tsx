import { Database, HardDrive, Loader2, RefreshCw, Save, Users } from 'lucide-react';

import { Alert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import type { AppInfo } from './contracts';
import { MiniStat } from './SettingsUi';

export function BackupCard({
  info,
  loading,
  busy,
  onBackup,
  onChooseRestore,
}: {
  info: AppInfo | null;
  loading: boolean;
  busy: boolean;
  onBackup: () => void;
  onChooseRestore: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Datos y respaldo</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-slate-600">
          Tus clases se guardan en este equipo. Crea una copia para moverla a otro
          equipo o conservarla por seguridad.
        </p>

        {loading ? (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 size={15} className="animate-spin" /> Leyendo información...
          </div>
        ) : info ? (
          <div className="grid grid-cols-3 gap-3">
            <MiniStat icon={Database} label="Clases" value={String(info.class_count)} />
            <MiniStat
              icon={Users}
              label="Estudiantes"
              value={String(info.student_count)}
            />
            <MiniStat
              icon={HardDrive}
              label="Versión"
              value={`v${info.version}`}
            />
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            onClick={onBackup}
            disabled={busy}
            className="gap-2 bg-indigo-600 hover:bg-indigo-500"
          >
            {busy ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Save size={16} />
            )}
            Crear copia de seguridad
          </Button>
          <Button
            variant="outline"
            onClick={onChooseRestore}
            disabled={busy}
            className="gap-2"
          >
            <RefreshCw size={16} /> Restaurar copia
          </Button>
        </div>

        <Alert tone="info">
          Los archivos originales se conservan junto a tus datos. Nada se envía a
          internet.
        </Alert>
      </CardContent>
    </Card>
  );
}
