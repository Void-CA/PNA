import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  FileSpreadsheet,
  FolderOpen,
  Loader2,
  RotateCcw,
  Save,
  UploadCloud,
  Users,
} from 'lucide-react';

import { Alert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { commitImport, pickExcelFiles, previewImport } from '@/features/imports/api';
import { useToast } from '@/shared/context/ToastContext';
import { saveQuickCheck } from '@/features/imports/quickCheck';
import type {
  FileImportPreview,
  ImportAssignment,
  ImportPreview,
} from '@/features/imports/contracts';
import {
  BatchReview,
  FileRow,
  Hint,
  type BatchConflict,
  type PendingUpdate,
} from './ImportWizardSections';

export function ImportWizard() {
  const navigate = useNavigate();
  const toast = useToast();
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [assignments, setAssignments] = useState<Record<string, number>>({});
  const [included, setIncluded] = useState<Record<string, boolean>>({});
  const [removed, setRemoved] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedWarnings, setExpandedWarnings] = useState<Record<string, boolean>>({});

  const activeFiles = useMemo(
    () => (preview ? preview.files.filter((file) => !removed[file.path]) : []),
    [preview, removed],
  );
  const includedFiles = useMemo(
    () => activeFiles.filter((file) => !!included[file.path]),
    [activeFiles, included],
  );
  const removedCount = Object.values(removed).filter(Boolean).length;
  const omittedIdentical = activeFiles.filter(
    (file) => !included[file.path] && file.existing_imports.some((item) => item.identical),
  ).length;

  const validation = useMemo(() => {
    if (!preview) {
      return {
        missing: 0,
        conflicts: [] as BatchConflict[],
        updates: [] as PendingUpdate[],
        ready: false,
      };
    }

    const missing = includedFiles.filter((file) => !assignments[file.path]).length;
    const conflictsByKey = new Map<string, BatchConflict>();
    const updates: PendingUpdate[] = [];

    for (const file of includedFiles) {
      const ordinal = assignments[file.path];
      if (!ordinal) continue;

      const key = `${file.metadata.period}|${file.metadata.course_code}|${file.metadata.group_label}|${ordinal}|${file.kind}`;
      const conflict = conflictsByKey.get(key);
      if (conflict) {
        conflict.files.push(file);
      } else {
        conflictsByKey.set(key, {
          key,
          kind: file.kind,
          ordinal,
          courseName: file.metadata.course_name ?? file.metadata.course_code ?? 'la clase',
          files: [file],
        });
      }

      const existing = file.existing_imports.find(
        (item) =>
          !item.identical && item.kind === file.kind && item.partial_ordinal === ordinal,
      );
      if (existing) {
        updates.push({ file, existing });
      }
    }

    const conflicts = Array.from(conflictsByKey.values()).filter(
      (conflict) => conflict.files.length > 1,
    );

    return {
      missing,
      conflicts,
      updates,
      ready: includedFiles.length > 0 && missing === 0 && conflicts.length === 0,
    };
  }, [preview, assignments, includedFiles]);

  const pickFiles = async () => {
    setError(null);
    try {
      const paths = await pickExcelFiles();
      if (paths.length === 0) return;

      setBusy(true);
      const result = await previewImport(paths);
      setPreview(result);

      const nextAssignments: Record<string, number> = {};
      const nextIncluded: Record<string, boolean> = {};
      result.files.forEach((file) => {
        if (file.suggested_partial) {
          nextAssignments[file.path] = file.suggested_partial;
        }
        // Solo se omite lo que es idéntico a lo ya guardado. Las versiones nuevas
        // se incluyen porque el flujo habitual es actualizar el parcial.
        nextIncluded[file.path] = !file.existing_imports.some((item) => item.identical);
      });
      setAssignments(nextAssignments);
      setIncluded(nextIncluded);
      setRemoved({});
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudieron leer los archivos');
    } finally {
      setBusy(false);
    }
  };

  const commit = async (persist: boolean) => {
    if (!preview || !validation.ready) return;

    setError(null);
    setBusy(true);
    try {
      const files: ImportAssignment[] = includedFiles.map((file) => ({
        path: file.path,
        partial_ordinal: assignments[file.path],
      }));
      const result = await commitImport({ files, persist });

      if (persist) {
        const saved = result.courses.find((course) => course.class_group_id !== null);
        if (saved?.class_group_id) {
          toast.push('Clase guardada en tu biblioteca');
          navigate(`/classes/${saved.class_group_id}`);
        } else {
          setError('Se guardaron los datos, pero no se pudo abrir la clase.');
        }
      } else {
        const quick = result.courses[0];
        if (quick) {
          saveQuickCheck({
            course: quick.course,
            metadata: quick.metadata,
            assignments: files,
          });
          navigate('/classes/quick');
        } else {
          setError('No se generó ningún análisis.');
        }
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo importar');
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setPreview(null);
    setAssignments({});
    setIncluded({});
    setRemoved({});
    setError(null);
  };

  const toggleIncluded = (path: string, value: boolean) => {
    setIncluded((current) => ({ ...current, [path]: value }));
  };

  if (!preview) {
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
            <Button onClick={pickFiles} disabled={busy} className="gap-2">
              {busy ? <Loader2 className="animate-spin" size={17} /> : <FolderOpen size={17} />}
              {busy ? 'Leyendo archivos...' : 'Elegir archivos'}
            </Button>
            <button
              onClick={() => navigate('/')}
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <button
            onClick={reset}
            className="text-xs font-semibold text-slate-500 hover:text-indigo-700 flex items-center gap-1"
          >
            <ArrowLeft size={13} /> Elegir otros archivos
          </button>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight mt-2">
            Revisar importación
          </h1>
          <p className="text-slate-500 mt-1">
            Confirma el parcial de cada archivo. Si ya existe una versión de ese parcial,
            este archivo la actualiza; si es idéntico a lo guardado, se omite.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={reset} disabled={busy}>
            Cancelar
          </Button>
          <Button
            variant="outline"
            onClick={() => commit(false)}
            disabled={busy || !validation.ready}
            className="gap-2"
          >
            {busy ? <Loader2 className="animate-spin" size={16} /> : <CheckCircle2 size={16} />}
            Analizar sin guardar
          </Button>
          <Button
            onClick={() => commit(true)}
            disabled={busy || !validation.ready}
            className="gap-2"
          >
            {busy ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
            Guardar en historial
          </Button>
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">
          {includedFiles.length} archivo{includedFiles.length === 1 ? '' : 's'} incluido
          {includedFiles.length === 1 ? '' : 's'}
        </Badge>
        {omittedIdentical > 0 && (
          <Badge variant="secondary">
            {omittedIdentical} idéntico{omittedIdentical === 1 ? '' : 's'} omitido
            {omittedIdentical === 1 ? '' : 's'}
          </Badge>
        )}
        {removedCount > 0 && (
          <button
            onClick={() => setRemoved({})}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-700"
          >
            <RotateCcw size={12} /> Restaurar {removedCount} quitado
            {removedCount === 1 ? '' : 's'}
          </button>
        )}
      </div>

      <BatchReview
        missing={validation.missing}
        conflicts={validation.conflicts}
        updates={validation.updates}
      />

      {includedFiles.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
          Incluye al menos un archivo para continuar.
        </div>
      )}

      <div className="space-y-5">
        {preview.groups.map((group) => {
          const groupFiles = group.files
            .map((index) => preview.files[index])
            .filter((file): file is FileImportPreview => !!file && !removed[file.path]);

          if (groupFiles.length === 0) return null;
          const groupIncluded = groupFiles.filter((file) => included[file.path]).length;

          return (
            <Card key={group.key} className="border-slate-200 shadow-sm">
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-slate-900">
                      {group.metadata.course_name ?? 'Asignatura sin nombre'}
                    </h2>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {group.metadata.period ?? 'Sin periodo'} ·{' '}
                      {group.metadata.course_code ?? 'Sin código'} ·{' '}
                      {group.metadata.group_label ?? 'Sin grupo'}
                      {group.metadata.program_label
                        ? ` · ${group.metadata.program_label}`
                        : ''}
                    </div>
                  </div>
                  <Badge variant="secondary">
                    {groupIncluded} de {groupFiles.length} archivo
                    {groupFiles.length === 1 ? '' : 's'}
                  </Badge>
                </div>

                <div className="space-y-3">
                  {groupFiles.map((file) => (
                    <FileRow
                      key={file.path}
                      file={file}
                      ordinal={assignments[file.path] ?? 0}
                      included={!!included[file.path]}
                      onChange={(ordinal) =>
                        setAssignments((current) => ({
                          ...current,
                          [file.path]: ordinal,
                        }))
                      }
                      onToggleInclude={(value) => toggleIncluded(file.path, value)}
                      onRemove={() => {
                        setRemoved((current) => ({ ...current, [file.path]: true }));
                        setIncluded((current) => ({ ...current, [file.path]: false }));
                      }}
                      warningsOpen={!!expandedWarnings[file.path]}
                      onToggleWarnings={() =>
                        setExpandedWarnings((current) => ({
                          ...current,
                          [file.path]: !current[file.path],
                        }))
                      }
                      onOpenClass={(classGroupId) => navigate(`/classes/${classGroupId}`)}
                    />
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
