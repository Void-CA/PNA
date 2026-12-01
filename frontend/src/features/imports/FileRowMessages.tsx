import { AlertTriangle, Info } from 'lucide-react';

import { Alert } from '@/shared/ui/alert';
import { feedbackTone } from '@/shared/lib/feedback';
import { fmtDate } from '@/shared/lib/format';
import { partialLabel } from '@/features/classes/lib/format';
import { warningText } from '@/features/imports/warnings';
import type {
  ExistingImportInfo,
  FileImportPreview,
} from '@/features/imports/contracts';

export function IdenticalNotice({
  identical,
  included,
  onToggleInclude,
  onOpenClass,
}: {
  identical: ExistingImportInfo;
  included: boolean;
  onToggleInclude: (value: boolean) => void;
  onOpenClass: (classGroupId: number) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600">
      <span className="inline-flex items-start gap-1.5">
        <Info
          size={13}
          className={`mt-0.5 shrink-0 ${feedbackTone.info.iconClass}`}
          aria-hidden
        />
        Mismos datos que la versión del {fmtDate(identical.imported_at)} en el{' '}
        {partialLabel(identical.partial_ordinal).toLowerCase()}.{' '}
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
  );
}

export function UpdateNotice({
  update,
  included,
  shrinks,
  onOpenClass,
}: {
  update: ExistingImportInfo;
  included: boolean;
  shrinks: boolean;
  onOpenClass: (classGroupId: number) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600">
      <span className="inline-flex items-start gap-1.5">
        <Info
          size={13}
          className={`mt-0.5 shrink-0 ${feedbackTone.info.iconClass}`}
          aria-hidden
        />
        {included ? 'Actualiza' : 'Actualizaría'} el{' '}
        {partialLabel(update.partial_ordinal).toLowerCase()}: reemplaza lo guardado
        el{' '}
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
  );
}

export function OlderNotice({
  allowOlder,
  onChange,
}: {
  allowOlder: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-xs text-amber-800">
      <AlertTriangle size={13} className="shrink-0" aria-hidden />
      <span>
        El archivo es anterior a la versión vigente. Reemplazarla requiere confirmación.
      </span>
      <input
        type="checkbox"
        checked={allowOlder}
        onChange={(event) => onChange(event.target.checked)}
        className="h-3.5 w-3.5 rounded border-amber-300 text-amber-700 focus:ring-amber-500"
      />
      <span className="font-semibold">Reemplazar igualmente</span>
    </label>
  );
}

export function FileWarningsButton({
  count,
  onClick,
}: {
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
    >
      <AlertTriangle
        size={12}
        className={feedbackTone.warning.iconClass}
        aria-hidden
      />
      {count} advertencia{count === 1 ? '' : 's'} del archivo
    </button>
  );
}

export function FileWarningsAlert({
  file,
  open,
}: {
  file: FileImportPreview;
  open: boolean;
}) {
  if (!open || file.warnings.length === 0) return null;
  return (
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
  );
}
