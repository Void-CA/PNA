import { Alert } from '@/shared/ui/alert';
import {
  ClassList,
  ClassRow,
  EmptyLibrary,
  LibrarySkeleton,
  NoMatches,
  RecentClassCard,
  SectionTitle,
} from './LibrarySections';
import type { LibraryActions } from './useLibraryActions';
import type { LibraryView } from './useLibraryView';

export function LibraryContent({
  view,
  actions,
  isArchived,
  onImport,
}: {
  view: LibraryView;
  actions: LibraryActions;
  isArchived: boolean;
  onImport: () => void;
}) {
  return (
    <>
      {view.error && (
        <Alert tone="error" className="mb-4">
          {view.error}
        </Alert>
      )}

      {view.loading && view.classes.length === 0 ? (
        <LibrarySkeleton />
      ) : !isArchived && !view.hasFilters && view.recent.length > 0 ? (
        <>
          <SectionTitle title="Continuar" hint="Últimas clases que abriste" />
          <div className="mb-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {view.recent.map((item) => (
              <RecentClassCard
                key={item.class_group_id}
                item={item}
                onOpen={() => actions.openClass(item.class_group_id)}
                onPin={() => actions.togglePin(item)}
                onArchive={() => actions.archive(item)}
                onDelete={() => actions.setDeleteTarget(item)}
              />
            ))}
          </div>

          {view.pinned.length > 0 && (
            <>
              <SectionTitle
                title="Fijadas"
                hint="Accesos que quieres tener siempre a mano"
              />
              <div className="mb-6 space-y-2">
                {view.pinned.map((item) => (
                  <ClassRow
                    key={item.class_group_id}
                    item={item}
                    onOpen={() => actions.openClass(item.class_group_id)}
                    onPin={() => actions.togglePin(item)}
                    onArchive={() => actions.archive(item)}
                    onDelete={() => actions.setDeleteTarget(item)}
                    onRestore={() => actions.restore(item)}
                    archived={false}
                  />
                ))}
              </div>
            </>
          )}

          {view.classes.length > 3 && (
            <>
              <SectionTitle
                title="Todas las activas"
                hint={`${view.filtered.length} clase${
                  view.filtered.length === 1 ? '' : 's'
                }`}
              />
              <ClassList
                classes={view.filtered}
                archived={false}
                onOpen={actions.openClass}
                onPin={actions.togglePin}
                onArchive={actions.archive}
                onRestore={actions.restore}
                onDelete={actions.setDeleteTarget}
              />
            </>
          )}
        </>
      ) : view.filtered.length === 0 ? (
        view.classes.length === 0 ? (
          <EmptyLibrary archived={isArchived} onImport={onImport} />
        ) : (
          <NoMatches />
        )
      ) : (
        <ClassList
          classes={view.filtered}
          archived={isArchived}
          onOpen={actions.openClass}
          onPin={actions.togglePin}
          onArchive={actions.archive}
          onRestore={actions.restore}
          onDelete={actions.setDeleteTarget}
        />
      )}
    </>
  );
}
