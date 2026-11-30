import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useToast } from '@/shared/context/ToastContext';
import { deleteClass, setClassArchived, setClassPinned } from '../api';

export function useClassChromeActions({
  numericId,
  detailPinned,
  reload,
}: {
  numericId: number | null;
  detailPinned: boolean | undefined;
  reload: () => Promise<void>;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [pinned, setPinned] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setPinned(detailPinned ?? false);
  }, [detailPinned]);

  const togglePinned = async () => {
    if (!numericId) return;
    const next = !pinned;
    try {
      await setClassPinned(numericId, next);
      setPinned(next);
      toast.push(next ? 'Clase fijada en tu inicio' : 'Clase quitada de fijadas');
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo actualizar la clase',
        'error',
      );
    }
  };

  const archiveClass = async () => {
    if (!numericId) return;
    try {
      await setClassArchived(numericId, true);
      toast.push('Clase archivada');
      navigate('/');
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo archivar la clase',
        'error',
      );
    }
  };

  const restoreClass = async () => {
    if (!numericId) return;
    try {
      await setClassArchived(numericId, false);
      toast.push('Clase restaurada a tu inicio');
      await reload();
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo restaurar la clase',
        'error',
      );
    }
  };

  const handleDeleteClass = async () => {
    if (!numericId) return;
    try {
      await deleteClass(numericId);
      setConfirmDelete(false);
      toast.push('Clase eliminada');
      navigate('/');
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo eliminar la clase',
        'error',
      );
    }
  };

  return {
    pinned,
    confirmDelete,
    setConfirmDelete,
    togglePinned,
    archiveClass,
    restoreClass,
    handleDeleteClass,
  };
}
