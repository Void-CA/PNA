import { useEffect, useState } from 'react';
import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {
  Archive,
  BookOpen,
  CalendarDays,
  ChartNoAxesColumn,
  ClipboardList,
  FolderOpen,
  Loader2,
  MoreHorizontal,
  Pin,
  PinOff,
  Save,
  Trash2,
  UsersRound,
} from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { PageHeader } from '@/shared/components/PageHeader';
import { ExportMenu } from '@/features/classes/workspace/export/ExportMenu';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { useToast } from '@/shared/context/ToastContext';
import { deleteClass, setClassArchived, setClassPinned } from '../api';
import { fmtNumber } from '@/shared/lib/format';
import { classTitle, partialLabel } from '@/features/classes/lib/format';
import type { PartialSelection } from '../types';

const TABS = [
  { path: '', label: 'Resumen', icon: BookOpen, end: true },
  { path: 'students', label: 'Estudiantes', icon: UsersRound },
  { path: 'evaluations', label: 'Evaluaciones', icon: ClipboardList },
  { path: 'attendance', label: 'Asistencia', icon: CalendarDays },
  { path: 'analysis', label: 'Análisis', icon: ChartNoAxesColumn },
  { path: 'imports', label: 'Importaciones', icon: FolderOpen },
];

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
  const toast = useToast();

  const [pinned, setPinned] = useState(false);
  const archived = detail?.archived ?? false;
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setPinned(detail?.pinned ?? false);
  }, [detail?.pinned]);

  if (loading) {
    return <ClassSkeleton />;
  }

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
  const search = location.search;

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

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: classTitle(metadata) }]}
        title={classTitle(metadata)}
        metadata={
          <>
            <Badge variant="secondary">{metadata.period ?? 'Sin periodo'}</Badge>
            <Badge variant="outline">{metadata.course_code ?? 'Sin código'}</Badge>
            <Badge variant="outline">{metadata.group_label ?? 'Sin grupo'}</Badge>
            {metadata.year_label && <Badge variant="outline">{metadata.year_label}</Badge>}
            {metadata.program_label && <Badge variant="info">{metadata.program_label}</Badge>}
            {isQuick && <Badge variant="warning">Vista rápida</Badge>}
            {archived && <Badge variant="secondary">Archivada</Badge>}
          </>
        }
        actions={
          <>
            <ExportMenu course={course} partial={selectedPartial} />
            {isQuick ? (
              <>
                <Button
                  onClick={saveQuick}
                  disabled={savingQuick}
                  className="gap-2 bg-indigo-600 hover:bg-indigo-500"
                >
                  {savingQuick ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Save size={15} />
                  )}
                  Guardar
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    navigate('/import');
                  }}
                >
                  Descartar
                </Button>
              </>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" aria-label="Más acciones">
                    <MoreHorizontal size={17} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {!archived && (
                    <DropdownMenuItem onClick={togglePinned}>
                      {pinned ? <PinOff size={15} /> : <Pin size={15} />}
                      {pinned ? 'Quitar de fijadas' : 'Fijar en inicio'}
                    </DropdownMenuItem>
                  )}
                  {archived ? (
                    <DropdownMenuItem onClick={restoreClass}>
                      <Archive size={15} />
                      Restaurar a inicio
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem onClick={archiveClass}>
                      <Archive size={15} />
                      Archivar clase
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    destructive
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 size={15} />
                    Eliminar clase
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </>
        }
      />

      <PartialSwitcher
        course={course}
        selected={selectedPartial}
        onChange={setSelectedPartial}
      />

      <nav className="mb-5 flex items-center gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((tab) => (
          <NavLink
            key={tab.path}
            to={{ pathname: tab.path ? `${base}/${tab.path}` : base, search }}
            end={tab.end}
            className={({ isActive }) =>
              `relative flex h-10 shrink-0 items-center gap-1.5 px-3 text-[13px] font-semibold transition-colors ${
                isActive
                  ? 'text-indigo-700'
                  : 'text-slate-500 hover:text-slate-800'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <tab.icon size={15} />
                {tab.label}
                {isActive && (
                  <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-indigo-600" />
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <Outlet />

      <ConfirmDialog
        open={confirmDelete}
        title="¿Eliminar esta clase?"
        description="Se borrarán sus notas, asistencias e importaciones guardadas. Esta acción no se puede deshacer."
        confirmLabel="Eliminar clase"
        tone="danger"
        onConfirm={handleDeleteClass}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

function PartialSwitcher({
  course,
  selected,
  onChange,
}: {
  course: NonNullable<ReturnType<typeof useClassData>['course']>;
  selected: PartialSelection;
  onChange: (value: PartialSelection) => void;
}) {
  const items: {
    value: PartialSelection;
    label: string;
    valueLabel: string;
    disabled: boolean;
  }[] = [
    {
      value: 1,
      label: 'Parcial 1',
      valueLabel: fmtNumber(course.partial1?.class.overall_average, 1),
      disabled: !course.partial1 && !course.attendance1,
    },
    {
      value: 2,
      label: 'Parcial 2',
      valueLabel: fmtNumber(course.partial2?.class.overall_average, 1),
      disabled: !course.partial2 && !course.attendance2,
    },
    {
      value: 'final',
      label: 'Final',
      valueLabel: fmtNumber(course.class.average_final, 1),
      disabled: false,
    },
  ];

  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div
        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
        role="group"
        aria-label="Parcial"
      >
        {items.map((item) => (
          <button
            key={String(item.value)}
            onClick={() => onChange(item.value)}
            disabled={item.disabled}
            aria-pressed={selected === item.value}
            className={`rounded-lg px-3 py-1.5 text-left transition-colors ${
              selected === item.value
                ? 'bg-indigo-50 text-indigo-900 ring-1 ring-inset ring-indigo-200'
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
            } disabled:cursor-not-allowed disabled:opacity-35`}
          >
            <span className="block text-[10px] font-bold uppercase tracking-wider">
              {item.label}
            </span>
            <span className="block text-sm font-black leading-tight">
              {item.valueLabel}
            </span>
          </button>
        ))}
      </div>

      <div className="text-xs text-slate-400">
        {course.class.student_count} estudiantes ·{' '}
        {selected === 'final'
          ? 'nota final = (NP1 + NP2) / 2'
          : partialSummary(course, selected)}
      </div>
    </div>
  );
}

function partialSummary(
  course: NonNullable<ReturnType<typeof useClassData>['course']>,
  selected: PartialSelection,
): string {
  const partial = selected === 1 ? course.partial1 : course.partial2;
  if (!partial) return partialLabel(selected === 2 ? 2 : 1);
  return `máximo ${fmtNumber(partial.class.declared_total, 0)} pts`;
}

function ClassSkeleton() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-3 w-40 rounded bg-slate-200" />
      <div className="h-8 w-72 rounded bg-slate-200" />
      <div className="h-5 w-96 rounded bg-slate-100" />
      <div className="h-12 w-64 rounded-xl bg-slate-100" />
      <div className="h-10 w-full rounded bg-slate-100" />
      <div className="grid grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="h-24 rounded-xl bg-slate-100" />
        ))}
      </div>
    </div>
  );
}
