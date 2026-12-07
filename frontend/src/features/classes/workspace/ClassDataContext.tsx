import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { commitImport } from '@/features/imports/api';
import { getClass, touchClass } from '../api';
import { useToast } from '@/shared/context/ToastContext';
import {
  clearQuickCheck,
  readQuickCheck,
} from '@/features/imports/quickCheck';
import type { ImportAssignment } from '@/features/imports/contracts';
import type { ClassDetail } from '../contracts/class';
import type { CourseAnalysis } from '../contracts/course';
import type { ClassMetadata } from '../contracts/metadata';
import type { PartialSelection } from '../contracts/selection';

interface ClassDataContextValue {
  classId: string;
  numericId: number | null;
  isQuick: boolean;
  detail: ClassDetail | null;
  course: CourseAnalysis | null;
  metadata: ClassMetadata | null;
  selectedPartial: PartialSelection;
  setSelectedPartial: (value: PartialSelection) => void;
  loading: boolean;
  error: string | null;
  reload: (silent?: boolean) => Promise<void>;
  quickAssignments: ImportAssignment[];
  saveQuick: () => Promise<void>;
  savingQuick: boolean;
}

const ClassDataContext = createContext<ClassDataContextValue | null>(null);

export function ClassDataProvider({ children }: { children: ReactNode }) {
  const { classId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const isQuick = classId === 'quick';
  const numericId = !isQuick && classId ? Number(classId) : null;

  const [detail, setDetail] = useState<ClassDetail | null>(null);
  const [quickAssignments, setQuickAssignments] = useState<ImportAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingQuick, setSavingQuick] = useState(false);
  const touched = useRef<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);

    if (isQuick) {
      const quick = readQuickCheck();
      if (!quick) {
        setDetail(null);
        setQuickAssignments([]);
        setError('El análisis rápido ya no está disponible. Importa los archivos de nuevo.');
      } else {
        setDetail({
          class_group_id: 0,
          metadata: quick.metadata,
          partials: [],
          imports: [],
          course: quick.course,
          analytics: { partial1: null, partial2: null, projection: null },
          dataset: null,
          inconsistencies: [],
          pinned: false,
          archived: false,
          last_opened_at: null,
        });
        setQuickAssignments(quick.assignments);
      }
      if (!silent) setLoading(false);
      return;
    }

    if (!numericId || Number.isNaN(numericId)) {
      setError('La clase no existe.');
      if (!silent) setLoading(false);
      return;
    }

    try {
      const result = await getClass(numericId);
      setDetail(result);
      setQuickAssignments([]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo cargar la clase');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [isQuick, numericId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!numericId || touched.current === String(numericId)) return;
    touched.current = String(numericId);
    touchClass(numericId).catch(() => {
      // Opening the class still works if the audit update fails.
    });
  }, [numericId]);

  const course = detail?.course ?? null;
  const metadata = detail?.metadata ?? course?.metadata ?? null;

  const partialOneOpen =
    detail?.partials.find((partial) => partial.ordinal === 1)?.status === 'open';
  const fallbackPartial: PartialSelection =
    course?.class.finals_are_definitive
      ? 'final'
      : partialOneOpen
        ? 1
        : course?.partial2 || course?.attendance2
          ? 2
          : course?.partial1 || course?.attendance1
            ? 1
            : 'final';

  const rawPartial = searchParams.get('partial');
  const selectedPartial: PartialSelection =
    rawPartial === '1'
      ? 1
      : rawPartial === '2'
        ? 2
        : rawPartial === 'final'
          ? 'final'
          : fallbackPartial;

  const setSelectedPartial = useCallback(
    (value: PartialSelection) => {
      const next = new URLSearchParams(searchParams);
      next.set('partial', String(value));
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const saveQuick = useCallback(async () => {
    if (!quickAssignments.length) return;
    setSavingQuick(true);
    setError(null);
    try {
      const result = await commitImport({
        files: quickAssignments,
        persist: true,
      });
      const saved = result.courses.find((item) => item.class_group_id !== null);
      if (saved?.class_group_id) {
        clearQuickCheck();
        toast.push('Clase guardada en tu biblioteca');
        navigate(`/classes/${saved.class_group_id}`, { replace: true });
      } else {
        setError('No se pudo guardar la clase.');
      }
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'No se pudo guardar la clase',
      );
    } finally {
      setSavingQuick(false);
    }
  }, [quickAssignments, navigate, toast]);

  const value = useMemo(
    () => ({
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
      reload: load,
      quickAssignments,
      saveQuick,
      savingQuick,
    }),
    [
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
      load,
      quickAssignments,
      saveQuick,
      savingQuick,
    ],
  );

  return (
    <ClassDataContext.Provider value={value}>{children}</ClassDataContext.Provider>
  );
}

export function useClassData(): ClassDataContextValue {
  const context = useContext(ClassDataContext);
  if (!context) {
    throw new Error('useClassData must be used inside ClassDataProvider');
  }
  return context;
}
