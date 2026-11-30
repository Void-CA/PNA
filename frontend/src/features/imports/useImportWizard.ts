import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useToast } from '@/shared/context/ToastContext';
import { commitImport, pickExcelFiles, previewImport } from '@/features/imports/api';
import type {
  FileImportPreview,
  ImportAssignment,
  ImportPreview,
} from '@/features/imports/contracts';
import { saveQuickCheck } from '@/features/imports/quickCheck';
import { validateImportBatch } from './importValidation';

export function useImportWizard() {
  const navigate = useNavigate();
  const toast = useToast();
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [assignments, setAssignments] = useState<Record<string, number>>({});
  const [included, setIncluded] = useState<Record<string, boolean>>({});
  const [removed, setRemoved] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedWarnings, setExpandedWarnings] = useState<Record<string, boolean>>(
    {},
  );

  const activeFiles = useMemo(
    () => (preview ? preview.files.filter((file) => !removed[file.path]) : []),
    [preview, removed],
  );
  const includedFiles = useMemo(
    () => activeFiles.filter((file) => !!included[file.path]),
    [activeFiles, included],
  );
  const removedCount = Object.values(removed).filter(Boolean).length;
  const omittedIdentical = activeFiles.filter(
    (file) =>
      !included[file.path] &&
      file.existing_imports.some((item) => item.identical),
  ).length;

  const validation = useMemo(
    () => validateImportBatch(preview, includedFiles, assignments),
    [preview, assignments, includedFiles],
  );

  const pickFiles = async () => {
    setError(null);
    try {
      const paths = await pickExcelFiles();
      if (paths.length === 0) return;

      setBusy(true);
      const result = await previewImport(paths);
      setPreview(result);

      const nextAssignments: Record<string, number> = {};
      const nextIncluded: Record<string, boolean> = {};
      result.files.forEach((file) => {
        if (file.suggested_partial) {
          nextAssignments[file.path] = file.suggested_partial;
        }
        nextIncluded[file.path] = !file.existing_imports.some(
          (item) => item.identical,
        );
      });
      setAssignments(nextAssignments);
      setIncluded(nextIncluded);
      setRemoved({});
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'No se pudieron leer los archivos',
      );
    } finally {
      setBusy(false);
    }
  };

  const commit = async (persist: boolean) => {
    if (!preview || !validation.ready) return;

    setError(null);
    setBusy(true);
    try {
      const files: ImportAssignment[] = includedFiles.map((file) => ({
        path: file.path,
        partial_ordinal: assignments[file.path],
      }));
      const result = await commitImport({ files, persist });

      if (persist) {
        const saved = result.courses.find(
          (course) => course.class_group_id !== null,
        );
        if (saved?.class_group_id) {
          toast.push('Clase guardada en tu biblioteca');
          navigate(`/classes/${saved.class_group_id}`);
        } else {
          setError('Se guardaron los datos, pero no se pudo abrir la clase.');
        }
      } else {
        const quick = result.courses[0];
        if (quick) {
          saveQuickCheck({
            course: quick.course,
            metadata: quick.metadata,
            assignments: files,
          });
          navigate('/classes/quick');
        } else {
          setError('No se generó ningún análisis.');
        }
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo importar');
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setPreview(null);
    setAssignments({});
    setIncluded({});
    setRemoved({});
    setError(null);
  };

  const toggleIncluded = (path: string, value: boolean) => {
    setIncluded((current) => ({ ...current, [path]: value }));
  };

  const assignPartial = (path: string, ordinal: number) => {
    setAssignments((current) => ({ ...current, [path]: ordinal }));
  };

  const removeFile = (path: string) => {
    setRemoved((current) => ({ ...current, [path]: true }));
    setIncluded((current) => ({ ...current, [path]: false }));
  };

  const restoreRemoved = () => setRemoved({});

  const toggleWarnings = (path: string) => {
    setExpandedWarnings((current) => ({
      ...current,
      [path]: !current[path],
    }));
  };

  const openClass = (classGroupId: number) => navigate(`/classes/${classGroupId}`);

  const groupFiles = (group: ImportPreview['groups'][number]): FileImportPreview[] =>
    group.files
      .map((index) => preview?.files[index])
      .filter(
        (file): file is FileImportPreview => !!file && !removed[file.path],
      );

  return {
    preview,
    busy,
    error,
    included,
    assignments,
    expandedWarnings,
    activeFiles,
    includedFiles,
    removedCount,
    omittedIdentical,
    validation,
    pickFiles,
    commit,
    reset,
    toggleIncluded,
    assignPartial,
    removeFile,
    restoreRemoved,
    toggleWarnings,
    openClass,
    groupFiles,
  };
}
