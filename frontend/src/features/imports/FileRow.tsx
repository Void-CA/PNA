import { CheckCircle2, FileSpreadsheet, Trash2 } from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { partialLabel } from '@/features/classes/lib/format';
import type { FileImportPreview } from '@/features/imports/contracts';
import { isOlderThanActive } from './importValidation';
import {
  FileWarningsAlert,
  FileWarningsButton,
  IdenticalNotice,
  OlderNotice,
  UpdateNotice,
} from './FileRowMessages';

export function FileRow({
  file,
  ordinal,
  included,
  allowOlder,
  onChange,
  onToggleInclude,
  onToggleAllowOlder,
  onRemove,
  warningsOpen,
  onToggleWarnings,
  onOpenClass,
}: {
  file: FileImportPreview;
  ordinal: number;
  included: boolean;
  allowOlder: boolean;
  onChange: (ordinal: number) => void;
  onToggleInclude: (value: boolean) => void;
  onToggleAllowOlder: (value: boolean) => void;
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
            item.active &&
            !item.identical &&
            item.kind === file.kind &&
            item.partial_ordinal === ordinal,
        ) ?? null
      : null;
  const shrinks =
    update !== null &&
    (file.student_count < update.student_count ||
      (update.kind === 'grades'
        ? file.evaluation_count < update.item_count
        : file.session_count < update.item_count));
  const older = !identical && isOlderThanActive(file, ordinal);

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
              <IdenticalNotice
                identical={identical}
                included={included}
                onToggleInclude={onToggleInclude}
                onOpenClass={onOpenClass}
              />
            )}

            {!identical && update && (
              <UpdateNotice
                update={update}
                included={included}
                shrinks={shrinks}
                onOpenClass={onOpenClass}
              />
            )}

            {older && (
              <OlderNotice
                allowOlder={allowOlder}
                onChange={onToggleAllowOlder}
              />
            )}

            {file.warnings.length > 0 && (
              <FileWarningsButton
                count={file.warnings.length}
                onClick={onToggleWarnings}
              />
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Badge variant={isGrades ? 'info' : 'success'}>
            {isGrades ? 'Notas' : 'Asistencia'}
          </Badge>
          <div className="flex items-center gap-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Parcial
            </label>
            <select
              value={ordinal || ''}
              onChange={(event) => onChange(Number(event.target.value))}
              disabled={!included}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
            >
              <option value="">—</option>
              <option value={1}>{partialLabel(1)}</option>
              <option value={2}>{partialLabel(2)}</option>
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

      <FileWarningsAlert file={file} open={warningsOpen} />
    </div>
  );
}
