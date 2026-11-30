import { useNavigate } from 'react-router-dom';

import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { LibraryContent } from './LibraryContent';
import { LibraryFilters } from './LibraryFilters';
import { LibraryHeader } from './LibraryHeader';
import { useLibraryActions } from './useLibraryActions';
import { useLibraryView } from './useLibraryView';

interface LibraryPageProps {
  scope: 'active' | 'archived';
}

export function LibraryPage({ scope }: LibraryPageProps) {
  const navigate = useNavigate();
  const view = useLibraryView(scope);
  const actions = useLibraryActions({ stale: view.stale, reload: view.reload });
  const isArchived = scope === 'archived';
  const onImport = () => navigate('/import');

  return (
    <div>
      <LibraryHeader
        isArchived={isArchived}
        classes={view.classes}
        stats={view.stats}
        stale={view.stale}
        onImport={onImport}
        onReviewStale={() => actions.setArchiveSuggestions(true)}
      />
      <LibraryFilters view={view} isArchived={isArchived} />
      <LibraryContent
        view={view}
        actions={actions}
        isArchived={isArchived}
        onImport={onImport}
      />

      <ConfirmDialog
        open={!!actions.deleteTarget}
        title="¿Eliminar esta clase?"
        description={
          actions.deleteTarget
            ? `Se borrarán las notas y asistencias de ${actions.deleteTarget.course_name}. Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Eliminar"
        tone="danger"
        onConfirm={actions.remove}
        onCancel={() => actions.setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={actions.archiveSuggestions}
        title="Archivar clases sin actividad"
        description={
          view.stale.length > 0
            ? `Se archivarán ${view.stale.length} clase${
                view.stale.length === 1 ? '' : 's'
              }: ${view.stale
                .slice(0, 3)
                .map((item) => item.course_name)
                .join(', ')}${view.stale.length > 3 ? ' y más' : ''}. Podrás restaurarlas desde Archivo.`
            : ''
        }
        confirmLabel="Archivar"
        onConfirm={actions.archiveStale}
        onCancel={() => actions.setArchiveSuggestions(false)}
      />
    </div>
  );
}
