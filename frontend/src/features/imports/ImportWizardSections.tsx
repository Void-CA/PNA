import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  Info,
  Trash2,
  UploadCloud,
} from 'lucide-react';

import { Alert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { feedbackTone } from '@/shared/lib/feedback';
import { fmtDate } from '@/shared/lib/format';
import { warningText } from '@/features/imports/warnings';
import type {
  ExistingImportInfo,
  FileImportPreview,
} from '@/features/imports/contracts';

export interface BatchConflict {
  key: string;
  kind: 'grades' | 'attendance';
  ordinal: number;
  courseName: string;
  files: FileImportPreview[];
}

export interface PendingUpdate {
  file: FileImportPreview;
  existing: ExistingImportInfo;
}

export function BatchReview({
  missing,
  conflicts,
  updates,
}: {
  missing: number;
  conflicts: BatchConflict[];
  updates: PendingUpdate[];
}) {
  if (missing === 0 && conflicts.length === 0 && updates.length === 0) {
    return null;
  }

  const WarningIcon = feedbackTone.warning.icon;
  const InfoIcon = feedbackTone.info.icon;

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        <ClipboardList size={15} className="text-slate-400" />
        Revisión del lote
      </div>
      <ul className="mt-2 space-y-1.5 text-sm">
        {conflicts.map((conflict) => (
          <li key={conflict.key} className="flex items-start gap-2">
            <WarningIcon
              size={15}
              className={`mt-0.5 shrink-0 ${feedbackTone.warning.iconClass}`}
              aria-hidden
            />
            <span className="text-slate-600">
              Tienes {conflict.files.length} versiones de{' '}
              {conflict.kind === 'grades' ? 'notas' : 'asistencia'} para{' '}
              <strong className="font-semibold text-slate-800">{conflict.courseName}</strong>{' '}
              · Parcial {conflict.ordinal}:{' '}
              {conflict.files.map((file) => `«${file.file_name}»`).join(', ')}. Deja una
              sola.
            </span>
          </li>
        ))}
        {missing > 0 && (
          <li className="flex items-start gap-2">
            <WarningIcon
              size={15}
              className={`mt-0.5 shrink-0 ${feedbackTone.warning.iconClass}`}
              aria-hidden
            />
            <span className="text-slate-600">
              Asigna un parcial a {missing} archivo{missing === 1 ? '' : 's'} incluido
              {missing === 1 ? '' : 's'}.
            </span>
          </li>
        )}
        {updates.map(({ file, existing }) => (
          <li key={file.path} className="flex items-start gap-2">
            <InfoIcon
              size={15}
              className={`mt-0.5 shrink-0 ${feedbackTone.info.iconClass}`}
              aria-hidden
            />
            <span className="text-slate-600">
              Al guardar se actualizará{' '}
              <strong className="font-semibold text-slate-800">
                {file.metadata.course_name ?? 'la clase'}
              </strong>{' '}
              · Parcial {existing.partial_ordinal} con «{file.file_name}».
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function FileRow({
  file,
  ordinal,
  included,
  onChange,
  onToggleInclude,
  onRemove,
  warningsOpen,
  onToggleWarnings,
  onOpenClass,
}: {
  file: FileImportPreview;
  ordinal: number;
  included: boolean;
  onChange: (ordinal: number) => void;
  onToggleInclude: (value: boolean) => void;
  onRemove: () => void;
  warningsOpen: boolean;
  onToggleWarnings: () => void;
  onOpenClass: (classGroupId: number) => void;
}) {
  const isGrades = file.kind === 'grades';
  const identical =
    (ordinal > 0
      ? file.existing_imports.find(
          (item) => item.identical && item.partial_ordinal === ordinal,
        )
      : file.existing_imports.find((item) => item.identical)) ?? null;
  const update =
    ordinal > 0
      ? file.existing_imports.find(
          (item) =>
            !item.identical && item.kind === file.kind && item.partial_ordinal === ordinal,
        ) ?? null
      : null;
  const shrinks =
    update !== null &&
    (file.student_count < update.student_count ||
      (update.kind === 'grades'
        ? file.evaluation_count < update.item_count
        : file.session_count < update.item_count));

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

            {identical && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600">
                <span className="inline-flex items-start gap-1.5">
                  <Info
                    size={13}
                    className={`mt-0.5 shrink-0 ${feedbackTone.info.iconClass}`}
                    aria-hidden
                  />
                  Mismos datos que la versión del {fmtDate(identical.imported_at)} en el
                  Parcial {identical.partial_ordinal}.{' '}
                  {included
                    ? 'Se volverá a importar sin cambios.'
                    : 'Se omite para no repetir la importación.'}
                </span>
                <button
                  onClick={() => onToggleInclude(!included)}
                  className="font-bold text-indigo-700 underline underline-offset-2 hover:text-indigo-900"
                >
                  {included ? 'Omitir' : 'Incluir igualmente'}
                </button>
                <button
                  onClick={() => onOpenClass(identical.class_group_id)}
                  className="font-bold text-indigo-700 underline underline-offset-2 hover:text-indigo-900"
                >
                  Abrir clase
                </button>
              </div>
            )}

            {!identical && update && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600">
                <span className="inline-flex items-start gap-1.5">
                  <Info
                    size={13}
                    className={`mt-0.5 shrink-0 ${feedbackTone.info.iconClass}`}
                    aria-hidden
                  />
                  {included ? 'Actualiza' : 'Actualizaría'} el Parcial{' '}
                  {update.partial_ordinal}: reemplaza lo guardado el{' '}
                  {fmtDate(update.imported_at)}
                  {update.student_count > 0
                    ? ` (${update.student_count} estudiantes · ${update.item_count} ${
                        update.kind === 'grades' ? 'evaluaciones' : 'sesiones'
                      })`
                    : ''}
                  .
                </span>
                <button
                  onClick={() => onOpenClass(update.class_group_id)}
                  className="font-bold text-indigo-700 underline underline-offset-2 hover:text-indigo-900"
                >
                  Abrir clase
                </button>
                {shrinks && (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                    <AlertTriangle size={12} className="shrink-0" aria-hidden />
                    Trae menos datos que la versión guardada.
                  </span>
                )}
              </div>
            )}

            {file.warnings.length > 0 && (
              <button
                onClick={onToggleWarnings}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                <AlertTriangle
                  size={12}
                  className={feedbackTone.warning.iconClass}
                  aria-hidden
                />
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
          <Button
            variant="ghost"
            size="sm"
            onClick={onRemove}
            className="gap-1 text-slate-500 hover:text-rose-700"
            title="Quitar del lote"
          >
            <Trash2 size={14} /> Quitar
          </Button>
        </div>
      </div>

      {warningsOpen && file.warnings.length > 0 && (
        <Alert tone="warning" compact className="mt-3">
          <ul className="space-y-1">
            {file.warnings.map((warning, index) => (
              <li key={index}>
                {warningText(warning)}
                {warning.row !== null ? ` (fila ${warning.row + 1})` : ''}
              </li>
            ))}
          </ul>
        </Alert>
      )}
    </div>
  );
}

export function Hint({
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
