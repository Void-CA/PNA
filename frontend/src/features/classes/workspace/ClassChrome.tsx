import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';

import { Button } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { PageHeader } from '@/shared/components/PageHeader';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { ClassChromeHeader } from './ClassChromeHeader';
import { ClassSkeleton, PartialSwitcher } from './ClassChromeSections';
import { ClassTabs } from './ClassTabs';
import { useClassChromeActions } from './useClassChromeActions';

export function ClassChrome() {
  const {
    classId,
    numericId,
    isQuick,
    detail,
    course,
    metadata,
    selectedPartial,
    setSelectedPartial,
    loading,
    error,
    saveQuick,
    savingQuick,
    reload,
  } = useClassData();
  const navigate = useNavigate();
  const location = useLocation();
  const actions = useClassChromeActions({
    numericId,
    detailPinned: detail?.pinned,
    reload,
  });

  if (loading) return <ClassSkeleton />;

  if (!course || !metadata) {
    return (
      <div className="space-y-4">
        <PageHeader
          breadcrumbs={[{ label: 'Inicio', to: '/' }]}
          title="Clase no disponible"
          description={error ?? 'No se encontró la clase.'}
          actions={
            <Button variant="outline" onClick={() => navigate('/')}>
              Volver al inicio
            </Button>
          }
        />
      </div>
    );
  }

  const base = `/classes/${classId}`;
  const partialOnlyView =
    location.pathname === `${base}/evaluations` ||
    location.pathname.startsWith(`${base}/evaluations/`) ||
    location.pathname === `${base}/attendance`;

  if (selectedPartial === 'final' && partialOnlyView) {
    return <Navigate to={{ pathname: base, search: location.search }} replace />;
  }

  return (
    <div>
      <ClassChromeHeader
        metadata={metadata}
        course={course}
        selectedPartial={selectedPartial}
        projection={detail?.analytics?.projection ?? null}
        analytics={detail?.analytics ?? null}
        isQuick={isQuick}
        archived={detail?.archived ?? false}
        pinned={actions.pinned}
        savingQuick={savingQuick}
        onSaveQuick={saveQuick}
        onDiscard={() => navigate('/import')}
        onTogglePinned={actions.togglePinned}
        onArchive={actions.archiveClass}
        onRestore={actions.restoreClass}
        onDelete={() => actions.setConfirmDelete(true)}
      />

      <PartialSwitcher
        course={course}
        selected={selectedPartial}
        inconsistencies={detail?.inconsistencies ?? []}
        onChange={setSelectedPartial}
      />

      <ClassTabs
        base={base}
        search={location.search}
        selectedPartial={selectedPartial}
      />

      <Outlet />

      <ConfirmDialog
        open={actions.confirmDelete}
        title="¿Eliminar esta clase?"
        description="Se borrarán sus notas, asistencias e importaciones guardadas. Esta acción no se puede deshacer."
        confirmLabel="Eliminar clase"
        tone="danger"
        onConfirm={actions.handleDeleteClass}
        onCancel={() => actions.setConfirmDelete(false)}
      />
    </div>
  );
}
