import { useEffect, useState } from 'react';
import { openPath } from '@tauri-apps/plugin-opener';
import {
  Database,
  FolderOpen,
  HardDrive,
  Info,
  Loader2,
  Save,
  ShieldCheck,
  Users,
} from 'lucide-react';

import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { api } from '../../services/api';
import type { AppInfo } from '../../types/domain';

export function SettingsView() {
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;
    api
      .getAppInfo()
      .then((result) => {
        if (!cancelled) setInfo(result);
      })
      .catch((caught) => {
        if (!cancelled) {
          setMessage({
            text: caught instanceof Error ? caught.message : 'No se pudo leer la información',
            error: true,
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const backup = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const saved = await api.backupDatabase();
      if (saved) {
        setMessage({ text: 'Respaldo creado correctamente' });
      }
    } catch (caught) {
      setMessage({
        text: caught instanceof Error ? caught.message : 'No se pudo crear el respaldo',
        error: true,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600">
          Ajustes
        </div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight mt-1">
          Datos y respaldos
        </h1>
        <p className="text-slate-500 mt-1">
          PNA guarda todo localmente en SQLite. Nada se envía a internet.
        </p>
      </div>

      {message && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            message.error
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {message.text}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 size={15} className="animate-spin" /> Leyendo información...
        </div>
      ) : info ? (
        <>
          <div className="grid md:grid-cols-3 gap-3">
            <Stat icon={Database} label="Esquema" value={`v${info.schema_version}`} />
            <Stat icon={Users} label="Estudiantes" value={String(info.student_count)} />
            <Stat icon={HardDrive} label="Clases guardadas" value={String(info.class_count)} />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Base de datos</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Archivo
                </div>
                <div className="text-xs font-mono text-slate-700 break-all mt-1">
                  {info.database_path}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Carpeta de datos
                </div>
                <div className="text-xs font-mono text-slate-700 break-all mt-1">
                  {info.data_dir}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  className="gap-2"
                  onClick={() => openPath(info.data_dir)}
                >
                  <FolderOpen size={16} /> Abrir carpeta
                </Button>
                <Button onClick={backup} disabled={busy} className="gap-2">
                  {busy ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Save size={16} />
                  )}
                  Crear respaldo
                </Button>
              </div>
              <p className="text-xs text-slate-500">
                El respaldo usa <code>VACUUM INTO</code> para copiar la base de forma
                consistente mientras la aplicación está abierta. Guárdalo en un lugar seguro.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Acerca de PNA</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-600">
              <div className="flex items-center gap-2">
                <Badge variant="info">v{info.version}</Badge>
                <Badge variant="secondary">Tauri + Rust</Badge>
                <Badge variant="secondary">SQLite</Badge>
              </div>
              <p>
                Procesador de notas y asistencias para uso docente. La app funciona sin
                conexión y conserva las clases importadas para consultarlas después.
              </p>
              <div className="flex items-start gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-emerald-900">
                <ShieldCheck size={17} className="shrink-0 mt-0.5" />
                <span className="text-xs">
                  Los archivos originales se copian a la carpeta de datos al guardar una
                  clase. Puedes eliminarlos desde la biblioteca.
                </span>
              </div>
              <div className="flex items-start gap-2 rounded-lg bg-slate-50 border border-slate-200 p-3 text-slate-600">
                <Info size={17} className="shrink-0 mt-0.5" />
                <span className="text-xs">
                  Antes de restaurar un respaldo, cierra la aplicación y reemplaza{' '}
                  <code>pna.db</code> en la carpeta de datos.
                </span>
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Database;
  label: string;
  value: string;
}) {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-4 flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
          <Icon size={18} />
        </div>
        <div>
          <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
            {label}
          </div>
          <div className="text-xl font-black text-slate-900">{value}</div>
        </div>
      </CardContent>
    </Card>
  );
}
