import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useToast } from '@/shared/context/ToastContext';
import { deleteClass, setClassArchived, setClassPinned } from '../api';
import type { ClassListItem } from '../contracts/class';

export function useLibraryActions({
  stale,
  reload,
}: {
  stale: ClassListItem[];
  reload: () => void;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [deleteTarget, setDeleteTarget] = useState<ClassListItem | null>(null);
  const [archiveSuggestions, setArchiveSuggestions] = useState(false);

  const openClass = (classGroupId: number) => {
    navigate(`/classes/${classGroupId}`);
  };

  const togglePin = async (item: ClassListItem) => {
    try {
      await setClassPinned(item.class_group_id, !item.pinned);
      toast.push(item.pinned ? 'Clase quitada de fijadas' : 'Clase fijada en tu inicio');
      reload();
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo actualizar la clase',
        'error',
      );
    }
  };

  const archive = async (item: ClassListItem) => {
    try {
      await setClassArchived(item.class_group_id, true);
      toast.push('Clase archivada');
      reload();
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo archivar la clase',
        'error',
      );
    }
  };

  const restore = async (item: ClassListItem) => {
    try {
      await setClassArchived(item.class_group_id, false);
      toast.push('Clase restaurada a tu inicio');
      reload();
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo restaurar la clase',
        'error',
      );
    }
  };

  const remove = async () => {
    if (!deleteTarget) return;
    try {
      await deleteClass(deleteTarget.class_group_id);
      setDeleteTarget(null);
      toast.push('Clase eliminada');
      reload();
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo eliminar la clase',
        'error',
      );
    }
  };

  const archiveStale = async () => {
    setArchiveSuggestions(false);
    try {
      for (const item of stale) {
        await setClassArchived(item.class_group_id, true);
      }
      toast.push(
        stale.length === 1 ? 'Clase archivada' : `${stale.length} clases archivadas`,
      );
      reload();
    } catch (caught) {
      toast.push(
        caught instanceof Error
          ? caught.message
          : 'No se pudieron archivar las clases',
        'error',
      );
    }
  };

  return {
    deleteTarget,
    setDeleteTarget,
    archiveSuggestions,
    setArchiveSuggestions,
    openClass,
    togglePin,
    archive,
    restore,
    remove,
    archiveStale,
  };
}

export type LibraryActions = ReturnType<typeof useLibraryActions>;
