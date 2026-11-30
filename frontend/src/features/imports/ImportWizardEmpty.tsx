import {
  CheckCircle2,
  FileSpreadsheet,
  FolderOpen,
  Loader2,
  UploadCloud,
  Users,
} from 'lucide-react';

import { Alert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { Hint } from './ImportWizardSections';

export function ImportWizardEmpty({
  error,
  busy,
  onPickFiles,
  onBack,
}: {
  error: string | null;
  busy: boolean;
  onPickFiles: () => void;
  onBack: () => void;
}) {
  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div>
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600">
          Importar
        </div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight mt-1">
          Nuevos archivos
        </h1>
        <p className="text-slate-500 mt-1">
          Selecciona las notas y asistencias de uno o ambos parciales. Puedes analizarlas
          sin guardar o añadirlas a la biblioteca.
        </p>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      <Card className="border-dashed border-2 border-indigo-200 bg-white">
        <CardContent className="py-16 flex flex-col items-center text-center gap-5">
          <div className="h-20 w-20 rounded-3xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <UploadCloud size={38} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Selecciona los archivos Excel
            </h2>
            <p className="text-sm text-slate-500 mt-1 max-w-md">
              Archivos de <strong>notas</strong> y <strong>asistencia</strong>{' '}
              exportados por el sistema académico. Puedes elegir los 4 archivos de una
              clase a la vez.
            </p>
          </div>
          <Button onClick={onPickFiles} disabled={busy} className="gap-2">
            {busy ? (
              <Loader2 className="animate-spin" size={17} />
            ) : (
              <FolderOpen size={17} />
            )}
            {busy ? 'Leyendo archivos...' : 'Elegir archivos'}
          </Button>
          <button
            onClick={onBack}
            className="text-xs text-slate-400 hover:text-slate-700"
          >
            Volver a la biblioteca
          </button>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-3 gap-4">
        <Hint
          icon={FileSpreadsheet}
          title="Detección automática"
          text="El sistema reconoce periodo, asignatura, grupo y tipo de archivo."
        />
        <Hint
          icon={CheckCircle2}
          title="Chequeo rápido"
          text="Analiza sin escribir en la base y decide después si quieres guardarlo."
        />
        <Hint
          icon={Users}
          title="Siempre actualizado"
          text="Si reimportas un parcial, la versión nueva reemplaza los datos anteriores. Los archivos idénticos se omiten."
        />
      </div>
    </div>
  );
}
