import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CalendarCheck,
  Search,
  TrendingUp,
  UploadCloud,
  Users,
} from 'lucide-react';

import { Button } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { Alert } from '@/shared/ui/alert';
import { PageHeader } from '@/shared/components/PageHeader';
import { StatCard } from '@/shared/components/StatCard';
import { useLibrary } from '@/features/classes/library/useLibrary';
import { useDensity } from '@/shared/context/DensityContext';
import { useToast } from '@/shared/context/ToastContext';
import { deleteClass, setClassArchived, setClassPinned } from '../api';
import { fmtNumber, fmtPercent } from '@/shared/lib/format';
import type { ClassListItem } from '../contracts/class';
import {
  ClassList,
  ClassRow,
  EmptyLibrary,
  LibrarySkeleton,
  NoMatches,
  RecentClassCard,
  SectionTitle,
  activityTime,
} from './LibrarySections';

interface LibraryPageProps {
  scope: 'active' | 'archived';
}

export function LibraryPage({ scope }: LibraryPageProps) {
  const navigate = useNavigate();
  const toast = useToast();
  const { density } = useDensity();
  const { classes, loading, error, reload } = useLibrary(scope);
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState<ClassListItem | null>(null);
  const [archiveSuggestions, setArchiveSuggestions] = useState(false);

  const periods = useMemo(
    () =>
      Array.from(new Set(classes.map((item) => item.period))).sort((a, b) =>
        b.localeCompare(a, 'es'),
      ),
    [classes],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return classes.filter((item) => {
      const matchesSearch =
        !term ||
        [item.course_name, item.course_code, item.group_label, item.period]
          .join(' ')
          .toLowerCase()
          .includes(term);
      const matchesPeriod = period === 'all' || item.period === period;
      return matchesSearch && matchesPeriod;
    });
  }, [classes, search, period]);

  const hasFilters = search.trim().length > 0 || period !== 'all';
  const recent = useMemo(() => {
    if (scope !== 'active' || hasFilters) return [];
    return [...classes]
      .filter((item) => !item.pinned)
      .sort((a, b) => activityTime(b) - activityTime(a))
      .slice(0, 3);
  }, [classes, hasFilters, scope]);
  const pinned = useMemo(
    () => (scope === 'active' && !hasFilters ? classes.filter((item) => item.pinned) : []),
    [classes, hasFilters, scope],
  );
  const stale = useMemo(() => {
    if (scope !== 'active' || hasFilters) return [];
    const cutoff = Date.now() - 120 * 24 * 60 * 60 * 1000;
    return classes.filter(
      (item) => !item.pinned && activityTime(item) > 0 && activityTime(item) < cutoff,
    );
  }, [classes, hasFilters, scope]);

  const stats = useMemo(() => {
    const students = classes.reduce((sum, item) => sum + item.student_count, 0);
    const finals = classes
      .map((item) => item.average_final)
      .filter((value): value is number => value !== null);
    const attendance = classes
      .map((item) => item.attendance_pct)
      .filter((value): value is number => value !== null);
    return {
      students,
      average: finals.length
        ? finals.reduce((sum, value) => sum + value, 0) / finals.length
        : null,
      attendance: attendance.length
        ? attendance.reduce((sum, value) => sum + value, 0) / attendance.length
        : null,
    };
  }, [classes]);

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
        caught instanceof Error ? caught.message : 'No se pudieron archivar las clases',
        'error',
      );
    }
  };

  const isArchived = scope === 'archived';

  return (
    <div>
      <PageHeader
        eyebrow={isArchived ? 'Archivo' : undefined}
        title={isArchived ? 'Clases archivadas' : 'Inicio'}
        description={
          isArchived
            ? 'Clases fuera de tu pantalla principal. Restáuralas cuando las necesites.'
            : 'Tus clases activas, ordenadas por lo que estás revisando.'
        }
        breadcrumbs={isArchived ? [{ label: 'Inicio', to: '/' }, { label: 'Archivo' }] : undefined}
        actions={
          !isArchived ? (
            <Button
              onClick={() => navigate('/import')}
              className="gap-2 bg-indigo-600 hover:bg-indigo-500"
            >
              <UploadCloud size={16} />
              Importar archivos
            </Button>
          ) : undefined
        }
      />

      {!isArchived && classes.length > 0 && (
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard icon={BookOpen} label="Clases activas" value={String(classes.length)} />
          <StatCard icon={Users} label="Estudiantes" value={String(stats.students)} tone="blue" />
          <StatCard
            icon={TrendingUp}
            label="Promedio final"
            value={fmtNumber(stats.average, 1)}
            tone="emerald"
          />
          <StatCard
            icon={CalendarCheck}
            label="Asistencia media"
            value={fmtPercent(stats.attendance, 1)}
            tone="teal"
          />
        </div>
      )}

      {stale.length > 0 && (
        <Alert
          tone="warning"
          className="mb-5"
          title={
            stale.length === 1
              ? 'Hay una clase sin actividad reciente.'
              : `Hay ${stale.length} clases sin actividad reciente.`
          }
          actions={
            <Button variant="outline" onClick={() => setArchiveSuggestions(true)}>
              Revisar
            </Button>
          }
        >
          Puedes archivarlas para mantener tu inicio limpio.
        </Alert>
      )}

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar asignatura, grupo o periodo..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={period}
          onChange={(event) => setPeriod(event.target.value)}
          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="all">Todos los periodos</option>
          {periods.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        {!isArchived && (
          <div className="ml-auto text-xs text-slate-400">
            {density === 'compact'
              ? 'Vista compacta'
              : `${classes.length} clase${classes.length === 1 ? '' : 's'}`}
          </div>
        )}
      </div>

      {error && (
        <Alert tone="error" className="mb-4">
          {error}
        </Alert>
      )}

      {loading && classes.length === 0 ? (
        <LibrarySkeleton />
      ) : !isArchived && !hasFilters && recent.length > 0 ? (
        <>
          <SectionTitle title="Continuar" hint="Últimas clases que abriste" />
          <div className="mb-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {recent.map((item) => (
              <RecentClassCard
                key={item.class_group_id}
                item={item}
                onOpen={() => openClass(item.class_group_id)}
                onPin={() => togglePin(item)}
                onArchive={() => archive(item)}
                onDelete={() => setDeleteTarget(item)}
              />
            ))}
          </div>

          {pinned.length > 0 && (
            <>
              <SectionTitle title="Fijadas" hint="Accesos que quieres tener siempre a mano" />
              <div className="mb-6 space-y-2">
                {pinned.map((item) => (
                  <ClassRow
                    key={item.class_group_id}
                    item={item}
                    onOpen={() => openClass(item.class_group_id)}
                    onPin={() => togglePin(item)}
                    onArchive={() => archive(item)}
                    onDelete={() => setDeleteTarget(item)}
                    onRestore={() => restore(item)}
                    archived={false}
                  />
                ))}
              </div>
            </>
          )}

          {classes.length > 3 && (
            <>
              <SectionTitle
                title="Todas las activas"
                hint={`${filtered.length} clase${filtered.length === 1 ? '' : 's'}`}
              />
              <ClassList
                classes={filtered}
                archived={false}
                onOpen={openClass}
                onPin={togglePin}
                onArchive={archive}
                onRestore={restore}
                onDelete={setDeleteTarget}
              />
            </>
          )}
        </>
      ) : filtered.length === 0 ? (
        classes.length === 0 ? (
          <EmptyLibrary archived={isArchived} onImport={() => navigate('/import')} />
        ) : (
          <NoMatches />
        )
      ) : (
        <ClassList
          classes={filtered}
          archived={isArchived}
          onOpen={openClass}
          onPin={togglePin}
          onArchive={archive}
          onRestore={restore}
          onDelete={setDeleteTarget}
        />
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="¿Eliminar esta clase?"
        description={
          deleteTarget
            ? `Se borrarán las notas y asistencias de ${deleteTarget.course_name}. Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Eliminar"
        tone="danger"
        onConfirm={remove}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={archiveSuggestions}
        title="Archivar clases sin actividad"
        description={
          stale.length > 0
            ? `Se archivarán ${stale.length} clase${stale.length === 1 ? '' : 's'}: ${stale
                .slice(0, 3)
                .map((item) => item.course_name)
                .join(', ')}${stale.length > 3 ? ' y más' : ''}. Podrás restaurarlas desde Archivo.`
            : ''
        }
        confirmLabel="Archivar"
        onConfirm={archiveStale}
        onCancel={() => setArchiveSuggestions(false)}
      />
    </div>
  );
}
