import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Save,
} from 'lucide-react';

import { Alert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import type { ImportPreview } from '@/features/imports/contracts';
import { ImportGroupCard } from './ImportGroupCard';
import { BatchReview } from './ImportWizardSections';
import type { useImportWizard } from './useImportWizard';

type Wizard = ReturnType<typeof useImportWizard>;

export function ImportWizardReview({
  wizard,
  preview,
}: {
  wizard: Wizard;
  preview: ImportPreview;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <button
            onClick={wizard.reset}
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
          <Button variant="outline" onClick={wizard.reset} disabled={wizard.busy}>
            Cancelar
          </Button>
          <Button
            variant="outline"
            onClick={() => wizard.commit(false)}
            disabled={wizard.busy || !wizard.validation.ready}
            className="gap-2"
          >
            {wizard.busy ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <CheckCircle2 size={16} />
            )}
            Analizar sin guardar
          </Button>
          <Button
            onClick={() => wizard.commit(true)}
            disabled={wizard.busy || !wizard.validation.ready}
            className="gap-2"
          >
            {wizard.busy ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <Save size={16} />
            )}
            Guardar en historial
          </Button>
        </div>
      </div>

      {wizard.error && <Alert tone="error">{wizard.error}</Alert>}

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">
          {wizard.includedFiles.length} archivo
          {wizard.includedFiles.length === 1 ? '' : 's'} incluido
          {wizard.includedFiles.length === 1 ? '' : 's'}
        </Badge>
        {wizard.omittedIdentical > 0 && (
          <Badge variant="secondary">
            {wizard.omittedIdentical} idéntico
            {wizard.omittedIdentical === 1 ? '' : 's'} omitido
            {wizard.omittedIdentical === 1 ? '' : 's'}
          </Badge>
        )}
        {wizard.removedCount > 0 && (
          <button
            onClick={wizard.restoreRemoved}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-700"
          >
            <RotateCcw size={12} /> Restaurar {wizard.removedCount} quitado
            {wizard.removedCount === 1 ? '' : 's'}
          </button>
        )}
      </div>

      <BatchReview
        missing={wizard.validation.missing}
        olderPending={wizard.validation.olderPending}
        conflicts={wizard.validation.conflicts}
        updates={wizard.validation.updates}
      />

      {wizard.includedFiles.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
          Incluye al menos un archivo para continuar.
        </div>
      )}

      <div className="space-y-5">
        {preview.groups.map((group) => (
          <ImportGroupCard key={group.key} group={group} wizard={wizard} />
        ))}
      </div>
    </div>
  );
}
