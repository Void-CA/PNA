import { FolderOpen, FileSpreadsheet } from 'lucide-react';
import { revealItemInDir } from '@tauri-apps/plugin-opener';

import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { fmtDate } from '@/shared/lib/format';
import type { ClassDetail } from '@/features/classes/contracts/class';
import { partialLabel } from '@/features/classes/lib/format';
import type { ImportAssignment } from './contracts';

interface ImportsPanelProps {
  detail: ClassDetail | null;
  quickAssignments?: ImportAssignment[];
}

export function ImportsPanel({ detail, quickAssignments }: ImportsPanelProps) {
  const imports = detail?.imports ?? [];

  if (imports.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-12">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <FileSpreadsheet size={26} />
          </div>
          <div className="text-center mt-4">
            <h3 className="text-lg font-bold text-slate-800">Vista rápida</h3>
            <p className="text-sm text-slate-500 mt-1">
              Esta clase se analizó sin guardar. Sus archivos no están en la biblioteca.
            </p>
          </div>

          <div className="mt-6 space-y-2 max-w-2xl mx-auto">
            {(quickAssignments ?? []).map((assignment) => (
              <div
                key={assignment.path}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-800 truncate">
                    {assignment.path.split(/[\\/]/).pop()}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Archivo de origen
                  </div>
                </div>
                <Badge variant="secondary">{partialLabel(assignment.partial_ordinal)}</Badge>
              </div>
            ))}
          </div>

          <p className="text-xs text-slate-500 text-center mt-6">
            Pulsa “Guardar en historial” en la cabecera para conservar esta clase.
          </p>
        </CardContent>
      </Card>
    );
  }

  const reveal = async (path: string | null) => {
    if (!path) return;
    try {
      await revealItemInDir(path);
    } catch (error) {
      console.error('No se pudo abrir la carpeta', error);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-black text-slate-900">Importaciones</h2>
        <p className="text-sm text-slate-500">
          Archivos que dieron origen a los datos guardados de esta clase.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Historial</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Archivo</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Importado</TableHead>
                <TableHead className="text-right">Acción</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {imports.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-semibold text-slate-800">
                    {item.file_name}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={item.kind === 'grades' ? 'info' : 'success'}>
                        {item.kind === 'grades' ? 'Notas' : 'Asistencia'}
                      </Badge>
                      <Badge variant={item.active ? 'success' : 'secondary'}>
                        {item.active ? 'Vigente' : 'Histórico'}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {fmtDate(item.imported_at)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => reveal(item.stored_path)}
                      disabled={!item.stored_path}
                    >
                      <FolderOpen size={14} />
                      <span className="hidden lg:inline">Ver archivo</span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
