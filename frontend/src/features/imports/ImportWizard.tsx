import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileSpreadsheet,
  FolderOpen,
  Loader2,
  RotateCcw,
  Save,
  Trash2,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { commitImport, pickExcelFiles, previewImport } from '@/features/imports/api';
import { useToast } from '@/shared/context/ToastContext';
import { saveQuickCheck } from '@/features/imports/quickCheck';
import { warningText } from '@/features/imports/warnings';
import { fmtDate } from '@/shared/lib/format';
import type {
  FileImportPreview,
  ImportAssignment,
  ImportPreview,
} from '@/features/imports/types';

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
  const omittedDuplicates = activeFiles.filter(
    (file) => !!file.duplicate && !included[file.path],
  ).length;

  const validation = useMemo(() => {
    if (!preview) {
      return { missing: 0, duplicate: null as string | null, ready: false };
    }

    const missing = includedFiles.filter((file) => !assignments[file.path]).length;
    const seen = new Map<string, number>();
    let duplicate: string | null = null;

    for (const file of includedFiles) {
      const ordinal = assignments[file.path];
      if (!ordinal) continue;
      const key = `${file.metadata.period}|${file.metadata.course_code}|${file.metadata.group_label}|${ordinal}|${file.kind}`;
      const count = (seen.get(key) ?? 0) + 1;
      seen.set(key, count);
      if (count > 1) {
        duplicate = `Hay dos archivos incluidos de ${
          file.kind === 'grades' ? 'notas' : 'asistencia'
        } para el mismo parcial. Quita uno o cámbialo de parcial.`;
      }
    }

    return {
      missing,
      duplicate,
      ready: includedFiles.length > 0 && missing === 0 && duplicate === null,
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
        // Un archivo ya importado se omite por defecto para no duplicar datos.
        nextIncluded[file.path] = !file.duplicate;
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

        {error && <ErrorAlert message={error} />}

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
            title="Sin duplicados"
            text="Si un archivo ya fue importado, se omite por defecto y puedes decidir si actualizarlo."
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
            Confirma el parcial de cada archivo. Los archivos del mismo periodo, asignatura
            y grupo se agrupan en una clase.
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

      {error && <ErrorAlert message={error} />}

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">
          {includedFiles.length} archivo{includedFiles.length === 1 ? '' : 's'} incluido
          {includedFiles.length === 1 ? '' : 's'}
        </Badge>
        {omittedDuplicates > 0 && (
          <Badge variant="warning">
            {omittedDuplicates} duplicado{omittedDuplicates === 1 ? '' : 's'} omitido
            {omittedDuplicates === 1 ? '' : 's'}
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

      {activeFiles.some((file) => file.duplicate) && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900 flex items-start gap-2">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>
            Los archivos duplicados se omiten por defecto. Usa <strong>Actualizar</strong>{' '}
            para reemplazar los datos ya guardados, <strong>Abrir clase</strong> para
            revisarlos o <strong>Quitar</strong> para sacarlos del lote.
          </span>
        </div>
      )}

      {validation.missing > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex items-center gap-2">
          <AlertTriangle size={16} />
          Asigna un parcial a {validation.missing} archivo
          {validation.missing === 1 ? '' : 's'} incluido
          {validation.missing === 1 ? '' : 's'} para continuar.
        </div>
      )}
      {validation.duplicate && <ErrorAlert message={validation.duplicate} />}
      {includedFiles.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          No hay archivos incluidos en el lote. Incluye al menos uno para continuar.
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
                      onOpenDuplicate={() => {
                        if (file.duplicate) {
                          navigate(`/classes/${file.duplicate.class_group_id}`);
                        }
                      }}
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

function FileRow({
  file,
  ordinal,
  included,
  onChange,
  onToggleInclude,
  onRemove,
  warningsOpen,
  onToggleWarnings,
  onOpenDuplicate,
}: {
  file: FileImportPreview;
  ordinal: number;
  included: boolean;
  onChange: (ordinal: number) => void;
  onToggleInclude: (value: boolean) => void;
  onRemove: () => void;
  warningsOpen: boolean;
  onToggleWarnings: () => void;
  onOpenDuplicate: () => void;
}) {
  const isGrades = file.kind === 'grades';

  return (
    <div
      className={`rounded-xl border p-4 transition-colors ${
        included
          ? 'border-slate-200 bg-slate-50/50'
          : 'border-dashed border-slate-200 bg-white'
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <input
            type="checkbox"
            checked={included}
            onChange={(event) => onToggleInclude(event.target.checked)}
            aria-label={`Incluir ${file.file_name} en el lote`}
            className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <div
            className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
              isGrades
                ? 'bg-indigo-100 text-indigo-700'
                : 'bg-emerald-100 text-emerald-700'
            } ${included ? '' : 'opacity-60'}`}
          >
            {isGrades ? <FileSpreadsheet size={19} /> : <CheckCircle2 size={19} />}
          </div>
          <div className="min-w-0">
            <div
              className={`font-semibold truncate ${
                included ? 'text-slate-900' : 'text-slate-500'
              }`}
              title={file.file_name}
            >
              {file.file_name}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {isGrades
                ? `${file.student_count} estudiantes · ${file.evaluation_count} evaluaciones`
                : `${file.student_count} estudiantes · ${file.session_count} sesiones`}
            </div>

            {!included && (
              <Badge variant="secondary" className="mt-2">
                Omitido del lote
              </Badge>
            )}

            {file.duplicate && (
              <div
                className={`mt-2 flex flex-wrap items-center gap-2 text-xs rounded-lg px-2.5 py-1.5 border ${
                  included
                    ? 'text-indigo-800 bg-indigo-50 border-indigo-200'
                    : 'text-amber-800 bg-amber-50 border-amber-200'
                }`}
              >
                <AlertTriangle size={13} />
                <span>
                  {included ? 'Se actualizará la clase del' : 'Ya importado el'}{' '}
                  {fmtDate(file.duplicate.imported_at)} en {file.duplicate.period} ·{' '}
                  {file.duplicate.group_label}
                </span>
                <button
                  onClick={() => onToggleInclude(!included)}
                  className="font-bold underline underline-offset-2 hover:opacity-80"
                >
                  {included ? 'Omitir' : 'Actualizar'}
                </button>
                <button
                  onClick={onOpenDuplicate}
                  className="font-bold underline underline-offset-2 hover:opacity-80"
                >
                  Abrir clase
                </button>
                <button
                  onClick={onRemove}
                  className="font-bold underline underline-offset-2 hover:opacity-80"
                >
                  Quitar
                </button>
              </div>
            )}

            {file.warnings.length > 0 && (
              <button
                onClick={onToggleWarnings}
                className="mt-2 text-xs font-semibold text-amber-700 hover:text-amber-900"
              >
                {file.warnings.length} advertencia
                {file.warnings.length === 1 ? '' : 's'} del archivo
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Badge variant={isGrades ? 'info' : 'success'}>
            {isGrades ? 'Notas' : 'Asistencia'}
          </Badge>
          <div className="flex items-center gap-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Parcial
            </label>
            <select
              value={ordinal || ''}
              onChange={(event) => onChange(Number(event.target.value))}
              disabled={!included}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
            >
              <option value="">—</option>
              <option value={1}>Parcial 1</option>
              <option value={2}>Parcial 2</option>
            </select>
          </div>
          {!file.duplicate && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onRemove}
              className="gap-1 text-slate-500 hover:text-rose-700"
              title="Quitar del lote"
            >
              <Trash2 size={14} /> Quitar
            </Button>
          )}
        </div>
      </div>

      {warningsOpen && file.warnings.length > 0 && (
        <ul className="mt-3 space-y-1 border-t border-slate-200 pt-3">
          {file.warnings.map((warning, index) => (
            <li key={index} className="text-xs text-slate-600 flex items-start gap-2">
              <X size={12} className="mt-0.5 text-amber-500 shrink-0" />
              <span>
                {warningText(warning)}
                {warning.row !== null ? ` (fila ${warning.row + 1})` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Hint({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof UploadCloud;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 flex gap-3">
      <div className="h-9 w-9 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
        <Icon size={17} />
      </div>
      <div>
        <div className="text-sm font-bold text-slate-800">{title}</div>
        <div className="text-xs text-slate-500 mt-0.5">{text}</div>
      </div>
    </div>
  );
}

function ErrorAlert({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-center gap-2">
      <AlertTriangle size={16} />
      {message}
    </div>
  );
}
