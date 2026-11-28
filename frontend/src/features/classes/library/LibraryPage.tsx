import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Archive,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  MoreHorizontal,
  Pin,
  PinOff,
  Search,
  Trash2,
  TrendingUp,
  UploadCloud,
  Users,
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
import { PnaLogo } from '@/shared/brand/PnaLogo';
import { StatCard } from '@/shared/components/StatCard';
import { useLibrary } from '@/features/classes/library/useLibrary';
import { useDensity } from '@/shared/context/DensityContext';
import { useToast } from '@/shared/context/ToastContext';
import { deleteClass, setClassArchived, setClassPinned } from '../api';
import { fmtDate, fmtNumber, fmtPercent } from '@/shared/lib/format';
import { classTitle } from '@/features/classes/lib/format';
import type { ClassListItem } from '../domain/class';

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
        <div className="mb-5 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-2">
            <Archive size={17} className="mt-0.5 shrink-0" />
            <span>
              {stale.length === 1
                ? 'Hay una clase sin actividad reciente.'
                : `Hay ${stale.length} clases sin actividad reciente.`}{' '}
              Puedes archivarlas para mantener tu inicio limpio.
            </span>
          </div>
          <Button variant="outline" onClick={() => setArchiveSuggestions(true)}>
            Revisar
          </Button>
        </div>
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
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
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

function ClassList({
  classes,
  archived,
  onOpen,
  onPin,
  onArchive,
  onRestore,
  onDelete,
}: {
  classes: ClassListItem[];
  archived: boolean;
  onOpen: (id: number) => void;
  onPin: (item: ClassListItem) => void;
  onArchive: (item: ClassListItem) => void;
  onRestore: (item: ClassListItem) => void;
  onDelete: (item: ClassListItem) => void;
}) {
  if (classes.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white/60 py-12 text-center text-sm text-slate-500">
        No hay clases que coincidan con los filtros.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {classes.map((item) => (
        <ClassRow
          key={item.class_group_id}
          item={item}
          archived={archived}
          onOpen={() => onOpen(item.class_group_id)}
          onPin={() => onPin(item)}
          onArchive={() => onArchive(item)}
          onRestore={() => onRestore(item)}
          onDelete={() => onDelete(item)}
        />
      ))}
    </div>
  );
}

function ClassRow({
  item,
  archived,
  onOpen,
  onPin,
  onArchive,
  onRestore,
  onDelete,
}: {
  item: ClassListItem;
  archived: boolean;
  onOpen: () => void;
  onPin: () => void;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
}) {
  const { density } = useDensity();
  const compact = density === 'compact';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen();
        }
      }}
      className="group flex cursor-pointer flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm transition-all hover:border-indigo-300 hover:shadow-md sm:flex-row sm:items-center"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-bold text-slate-900">{item.course_name}</h3>
          {item.pinned && (
            <Pin size={13} className="shrink-0 text-indigo-500" fill="currentColor" />
          )}
          {archived && <Badge variant="secondary">Archivada</Badge>}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          <span>{item.course_code}</span>
          <span className="text-slate-300">·</span>
          <span>{item.period}</span>
          <span className="text-slate-300">·</span>
          <span>{item.group_label}</span>
          {!compact && item.program_label && (
            <>
              <span className="text-slate-300">·</span>
              <span>{item.program_label}</span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-5 text-right">
        <Metric label="Estud." value={String(item.student_count)} />
        <Metric label="Final" value={fmtNumber(item.average_final, 1)} />
        {!compact && (
          <Metric label="Asist." value={fmtPercent(item.attendance_pct, 0)} />
        )}
        <div className="hidden min-w-[110px] text-left text-[11px] text-slate-400 lg:block">
          {activityLabel(item, archived)}
        </div>
      </div>

      <div
        className="flex items-center gap-1 sm:pl-2"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Acciones">
              <MoreHorizontal size={16} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {!archived && (
              <DropdownMenuItem onClick={onPin}>
                {item.pinned ? <PinOff size={14} /> : <Pin size={14} />}
                {item.pinned ? 'Quitar de fijadas' : 'Fijar en inicio'}
              </DropdownMenuItem>
            )}
            {archived ? (
              <DropdownMenuItem onClick={onRestore}>
                <Archive size={14} />
                Restaurar
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={onArchive}>
                <Archive size={14} />
                Archivar
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onClick={onDelete}>
              <Trash2 size={14} />
              Eliminar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <ArrowRight
          size={15}
          className="text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-500"
        />
      </div>
    </div>
  );
}

function RecentClassCard({
  item,
  onOpen,
  onPin,
  onArchive,
  onDelete,
}: {
  item: ClassListItem;
  onOpen: () => void;
  onPin: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen();
        }
      }}
      className="group cursor-pointer rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-indigo-300 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-bold text-slate-900">{classTitle(item)}</h3>
          <div className="mt-0.5 text-xs text-slate-500">
            {item.period} · {item.group_label}
          </div>
        </div>
        <div
          className="flex items-center gap-1"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Acciones">
                <MoreHorizontal size={16} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onPin}>
                {item.pinned ? <PinOff size={14} /> : <Pin size={14} />}
                {item.pinned ? 'Quitar de fijadas' : 'Fijar en inicio'}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onArchive}>
                <Archive size={14} />
                Archivar
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onClick={onDelete}>
                <Trash2 size={14} />
                Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <MiniMetric label="Estud." value={String(item.student_count)} />
        <MiniMetric label="Final" value={fmtNumber(item.average_final, 1)} />
        <MiniMetric label="Asist." value={fmtPercent(item.attendance_pct, 0)} />
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-400">
        <span>{activityLabel(item, false)}</span>
        <span className="flex items-center gap-1 font-semibold text-indigo-600 opacity-0 transition-opacity group-hover:opacity-100">
          Abrir <ArrowRight size={12} />
        </span>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-[52px]">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </div>
      <div className="text-sm font-black text-slate-800 numeric">{value}</div>
    </div>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </div>
      <div className="text-base font-black text-slate-800 numeric">{value}</div>
    </div>
  );
}

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-2 flex items-end justify-between gap-2">
      <h2 className="text-sm font-black uppercase tracking-wider text-slate-500">
        {title}
      </h2>
      {hint && <span className="text-[11px] text-slate-400">{hint}</span>}
    </div>
  );
}

function activityTime(item: ClassListItem): number {
  return item.last_opened_at ?? item.last_import_at ?? 0;
}

function activityLabel(item: ClassListItem, archived: boolean): string {
  if (archived) {
    return item.archived_at ? `Archivada ${fmtDate(item.archived_at)}` : 'Archivada';
  }
  const time = activityTime(item);
  if (!time) return 'Sin actividad';
  return `Abierta ${fmtDate(time)}`;
}

function LibrarySkeleton() {
  return (
    <div className="space-y-3">
      {[0, 1, 2, 3].map((item) => (
        <div
          key={item}
          className="h-20 animate-pulse rounded-xl border border-slate-200 bg-slate-100/70"
        />
      ))}
    </div>
  );
}

function EmptyLibrary({
  archived,
  onImport,
}: {
  archived: boolean;
  onImport: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 px-6 py-16 text-center">
      <PnaLogo className="mx-auto h-16 w-16" />
      <h3 className="mt-4 text-lg font-bold text-slate-900">
        {archived ? 'El archivo está vacío' : 'Todavía no hay clases guardadas'}
      </h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
        {archived
          ? 'Cuando archives una clase, aparecerá aquí para que puedas restaurarla.'
          : 'Importa los archivos de notas y asistencia para guardarlos en tu biblioteca y consultarlos sin buscar los Excel.'}
      </p>
      {!archived && (
        <Button
          onClick={onImport}
          className="mt-5 gap-2 bg-indigo-600 hover:bg-indigo-500"
        >
          <UploadCloud size={16} />
          Importar archivos
        </Button>
      )}
    </div>
  );
}

function NoMatches() {
  return (
    <div className="rounded-xl border border-dashed border-slate-200 bg-white/60 py-12 text-center">
      <Search className="mx-auto text-slate-300" size={26} />
      <h3 className="mt-3 text-sm font-bold text-slate-800">No hay coincidencias</h3>
      <p className="text-xs text-slate-500 mt-1">
        Prueba con otro nombre o cambia el filtro de periodo.
      </p>
    </div>
  );
}
