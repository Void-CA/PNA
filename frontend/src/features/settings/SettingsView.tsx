import { useEffect, useState } from 'react';
import { openPath } from '@tauri-apps/plugin-opener';
import {
  Database,
  FolderOpen,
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
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { PageHeader } from '@/shared/components/PageHeader';
import { useDensity } from '@/shared/context/DensityContext';
import { useToast } from '@/shared/context/ToastContext';
import { fmtDate } from '@/shared/lib/format';
import {
  backupDatabase,
  getAppInfo,
  inspectBackup,
  pickBackupFile,
  restartApp,
  stageRestore,
} from './api';
import type { AppInfo, BackupInfo } from './types';

export function SettingsView() {
  const toast = useToast();
  const { density, setDensity } = useDensity();
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [restorePath, setRestorePath] = useState<string | null>(null);
  const [backupInfo, setBackupInfo] = useState<BackupInfo | null>(null);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreStep, setRestoreStep] = useState<'confirm' | 'restart'>('confirm');
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getAppInfo()
      .then((result) => {
        if (!cancelled) setInfo(result);
      })
      .catch((caught) => {
        if (!cancelled) {
          toast.push(
            caught instanceof Error ? caught.message : 'No se pudo leer la información',
            'error',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [toast]);

  const backup = async () => {
    setBusy(true);
    try {
      const saved = await backupDatabase();
      if (saved) toast.push('Copia de seguridad creada');
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo crear la copia',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const chooseRestore = async () => {
    try {
      const path = await pickBackupFile();
      if (!path) return;
      setBusy(true);
      const inspected = await inspectBackup(path);
      setBackupInfo(inspected);
      setRestorePath(path);
      setRestoreStep('confirm');
      setRestoreOpen(true);
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo leer la copia',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const confirmRestore = async () => {
    if (!restorePath) return;
    setRestoring(true);
    try {
      const staged = await stageRestore(restorePath);
      setBackupInfo(staged);
      setRestoreStep('restart');
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo preparar la restauración',
        'error',
      );
    } finally {
      setRestoring(false);
    }
  };

  const restart = async () => {
    try {
      await restartApp();
    } catch {
      // The app exits during restart.
    }
  };

  return (
    <div className="max-w-4xl">
      <PageHeader
        eyebrow="Ajustes"
        title="Preferencias y datos"
        description="Controla cómo se ve PNA y cómo proteger tu información."
      />

      <div className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>Preferencias</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-800">
                  Densidad de la interfaz
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Compacta muestra más información; cómoda deja más aire.
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                <button
                  onClick={() => setDensity('comfortable')}
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                    density === 'comfortable'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Cómoda
                </button>
                <button
                  onClick={() => setDensity('compact')}
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                    density === 'compact'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Compacta
                </button>
              </div>
            </div>
          </CardContent>
        </Card>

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
                <MiniStat icon={Users} label="Estudiantes" value={String(info.student_count)} />
                <MiniStat icon={HardDrive} label="Versión" value={`v${info.version}`} />
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button onClick={backup} disabled={busy} className="gap-2 bg-indigo-600 hover:bg-indigo-500">
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                Crear copia de seguridad
              </Button>
              <Button variant="outline" onClick={chooseRestore} disabled={busy} className="gap-2">
                <RefreshCw size={16} /> Restaurar copia
              </Button>
            </div>

            <div className="flex items-start gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-emerald-900">
              <ShieldCheck size={17} className="shrink-0 mt-0.5" />
              <span className="text-xs leading-relaxed">
                Los archivos originales se conservan junto a tus datos. Nada se envía a
                internet.
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Acerca de PNA</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-slate-600">
            <div className="flex items-center gap-2">
              <Badge variant="info">v{info?.version ?? '—'}</Badge>
              <Badge variant="secondary">Funciona sin conexión</Badge>
            </div>
            <p>
              PNA reúne notas, evaluaciones y asistencia para que puedas tomar decisiones
              con una vista clara del curso.
            </p>
            <details className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <summary className="cursor-pointer text-xs font-semibold text-slate-600">
                Información para soporte
              </summary>
              <div className="mt-2 space-y-1.5 text-[11px] text-slate-500">
                <div className="break-all">
                  <strong className="text-slate-600">Datos:</strong> {info?.data_dir}
                </div>
                <div className="break-all">
                  <strong className="text-slate-600">Base:</strong> {info?.database_path}
                </div>
                <div>
                  <strong className="text-slate-600">Versión de datos:</strong>{' '}
                  {info?.schema_version}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-1 h-7 gap-1.5 px-2 text-[11px]"
                  onClick={() => info && openPath(info.data_dir)}
                >
                  <FolderOpen size={13} /> Abrir carpeta de datos
                </Button>
              </div>
            </details>
            <div className="flex items-start gap-2 rounded-lg bg-slate-50 border border-slate-200 p-3">
              <Info size={16} className="shrink-0 mt-0.5" />
              <span className="text-xs">
                Para restaurar una copia, PNA guarda la base actual y aplica el respaldo
                al reiniciar. Así no se pierde información si algo falla.
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={restoreOpen}
        onOpenChange={(value) => {
          if (!value) {
            setRestoreOpen(false);
            setRestoreStep('confirm');
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {restoreStep === 'confirm'
                ? 'Restaurar copia de seguridad'
                : 'Restauración preparada'}
            </DialogTitle>
            <DialogDescription>
              {restoreStep === 'confirm'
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
            {restoreStep === 'confirm' ? (
              <>
                <Button variant="outline" onClick={() => setRestoreOpen(false)}>
                  Cancelar
                </Button>
                <Button
                  variant="destructive"
                  onClick={confirmRestore}
                  disabled={restoring}
                >
                  {restoring ? <Loader2 size={15} className="animate-spin" /> : null}
                  Restaurar
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    setRestoreOpen(false);
                    setRestoreStep('confirm');
                  }}
                >
                  Más tarde
                </Button>
                <Button onClick={restart} className="gap-2">
                  <RefreshCw size={15} /> Reiniciar ahora
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MiniStat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Database;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
        <Icon size={12} /> {label}
      </div>
      <div className="mt-1 text-lg font-black text-slate-900">{value}</div>
    </div>
  );
}
