import {
  Archive,
  ArrowRight,
  MoreHorizontal,
  Pin,
  PinOff,
  Search,
  Trash2,
  UploadCloud,
} from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { PnaLogo } from '@/shared/brand/PnaLogo';
import { useDensity } from '@/shared/context/DensityContext';
import { fmtDate, fmtNumber, fmtPercent } from '@/shared/lib/format';
import { classTitle } from '@/features/classes/lib/format';
import type { ClassListItem } from '../contracts/class';

export function ClassList({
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

export function ClassRow({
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
        <Metric
          label={item.finals_are_definitive ? 'Final' : 'Final prov.'}
          value={fmtNumber(item.average_final, 1)}
        />
        {!compact && (
          <Metric label="Asist." value={fmtPercent(item.attendance_pct, 0)} />
        )}
        <div className="hidden min-w-[110px] text-left text-[11px] text-slate-500 lg:block">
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

export function RecentClassCard({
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
        <MiniMetric
          label={item.finals_are_definitive ? 'Final' : 'Final prov.'}
          value={fmtNumber(item.average_final, 1)}
        />
        <MiniMetric label="Asist." value={fmtPercent(item.attendance_pct, 0)} />
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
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
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="text-sm font-black text-slate-800 numeric">{value}</div>
    </div>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="text-base font-black text-slate-800 numeric">{value}</div>
    </div>
  );
}

export function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-2 flex items-end justify-between gap-2">
      <h2 className="text-sm font-black uppercase tracking-wider text-slate-500">
        {title}
      </h2>
      {hint && <span className="text-[11px] text-slate-500">{hint}</span>}
    </div>
  );
}

export function activityTime(item: ClassListItem): number {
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

export function LibrarySkeleton() {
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

export function EmptyLibrary({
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

export function NoMatches() {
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
