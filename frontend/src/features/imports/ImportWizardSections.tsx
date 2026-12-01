import { ClipboardList, UploadCloud } from 'lucide-react';

import { feedbackTone } from '@/shared/lib/feedback';
import { partialLabel } from '@/features/classes/lib/format';
import type { BatchConflict, PendingUpdate } from './importValidation';

export type { BatchConflict, PendingUpdate } from './importValidation';

export function BatchReview({
  missing,
  olderPending,
  conflicts,
  updates,
}: {
  missing: number;
  olderPending: number;
  conflicts: BatchConflict[];
  updates: PendingUpdate[];
}) {
  if (
    missing === 0 &&
    olderPending === 0 &&
    conflicts.length === 0 &&
    updates.length === 0
  ) {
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
              · {partialLabel(conflict.ordinal)}:{' '}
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
        {olderPending > 0 && (
          <li className="flex items-start gap-2">
            <WarningIcon
              size={15}
              className={`mt-0.5 shrink-0 ${feedbackTone.warning.iconClass}`}
              aria-hidden
            />
            <span className="text-slate-600">
              Confirma {olderPending} archivo{olderPending === 1 ? '' : 's'} anterior
              {olderPending === 1 ? '' : 'es'} a la versión vigente.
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
              · {partialLabel(existing.partial_ordinal)} con «{file.file_name}».
            </span>
          </li>
        ))}
      </ul>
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
