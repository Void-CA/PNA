import { useEffect, useState } from 'react';

import { useToast } from '@/shared/context/ToastContext';
import {
  backupDatabase,
  getAppInfo,
  inspectBackup,
  pickBackupFile,
  restartApp,
  stageRestore,
} from './api';
import type { AppInfo, BackupInfo } from './contracts';

export type RestoreStep = 'confirm' | 'restart';

export function useSettingsData() {
  const toast = useToast();
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [restorePath, setRestorePath] = useState<string | null>(null);
  const [backupInfo, setBackupInfo] = useState<BackupInfo | null>(null);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreStep, setRestoreStep] = useState<RestoreStep>('confirm');
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getAppInfo()
      .then((result) => {
        if (!cancelled) setInfo(result);
      })
      .catch((caught) => {
        if (!cancelled) {
          toast.push(
            caught instanceof Error
              ? caught.message
              : 'No se pudo leer la información',
            'error',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [toast]);

  const backup = async () => {
    setBusy(true);
    try {
      const saved = await backupDatabase();
      if (saved) toast.push('Copia de seguridad creada');
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo crear la copia',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const chooseRestore = async () => {
    try {
      const path = await pickBackupFile();
      if (!path) return;
      setBusy(true);
      const inspected = await inspectBackup(path);
      setBackupInfo(inspected);
      setRestorePath(path);
      setRestoreStep('confirm');
      setRestoreOpen(true);
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo leer la copia',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const confirmRestore = async () => {
    if (!restorePath) return;
    setRestoring(true);
    try {
      const staged = await stageRestore(restorePath);
      setBackupInfo(staged);
      setRestoreStep('restart');
    } catch (caught) {
      toast.push(
        caught instanceof Error
          ? caught.message
          : 'No se pudo preparar la restauración',
        'error',
      );
    } finally {
      setRestoring(false);
    }
  };

  const restart = async () => {
    try {
      await restartApp();
    } catch {
      // The app exits during restart.
    }
  };

  const closeRestore = () => {
    setRestoreOpen(false);
    setRestoreStep('confirm');
  };

  return {
    info,
    loading,
    busy,
    backupInfo,
    restoreOpen,
    restoreStep,
    restoring,
    backup,
    chooseRestore,
    confirmRestore,
    restart,
    closeRestore,
  };
}
