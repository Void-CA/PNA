import {
  Database,
  DatabaseBackup,
  HardDrive,
  Info,
  Loader2,
  RefreshCw,
  Save,
  ShieldCheck,
  Users,
} from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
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
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <DatabaseBackup size={16} />
          </span>
          Datos y respaldo
          <Badge variant="success" className="ml-auto gap-1">
            <ShieldCheck size={11} />
            Solo local
          </Badge>
        </CardTitle>
        <CardDescription className="pl-10 text-xs">
          Tu base vive en este equipo. Crea copias para moverla o conservarla.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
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

        <div className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
          <Info size={14} className="mt-0.5 shrink-0 text-slate-400" />
          <span>
            Los archivos originales se conservan junto a tus datos. La
            restauración se aplica al reiniciar y guarda un respaldo de la base
            actual.
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
