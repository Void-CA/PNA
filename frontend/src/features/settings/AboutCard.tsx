import { openPath } from '@tauri-apps/plugin-opener';
import { FolderOpen } from 'lucide-react';

import { Alert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import type { AppInfo } from './contracts';

export function AboutCard({ info }: { info: AppInfo | null }) {
  return (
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
        <Alert tone="info" compact>
          Para restaurar una copia, PNA guarda la base actual y aplica el respaldo
          al reiniciar. Así no se pierde información si algo falla.
        </Alert>
      </CardContent>
    </Card>
  );
}
