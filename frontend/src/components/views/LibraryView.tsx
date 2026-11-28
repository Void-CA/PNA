import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  GraduationCap,
  Search,
  Trash2,
  TrendingUp,
  UploadCloud,
  Users,
} from 'lucide-react';

import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { fmtDate, fmtNumber, fmtPercent } from '../../lib/format';
import type { ClassListItem } from '../../types/domain';

interface LibraryViewProps {
  classes: ClassListItem[];
  loading: boolean;
  error: string | null;
  onOpen: (classGroupId: number) => void;
  onImport: () => void;
  onDelete: (classGroupId: number) => void;
  onRefresh: () => void;
}

export function LibraryView({
  classes,
  loading,
  error,
  onOpen,
  onImport,
  onDelete,
  onRefresh,
}: LibraryViewProps) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return classes;
    return classes.filter((item) =>
      [item.course_name, item.course_code, item.group_label, item.period]
        .join(' ')
        .toLowerCase()
        .includes(term),
    );
  }, [classes, search]);

  const totals = useMemo(() => {
    const students = classes.reduce((sum, item) => sum + item.student_count, 0);
    const averages = classes
      .map((item) => item.average_final)
      .filter((value): value is number => value !== null);
    const attendance = classes
      .map((item) => item.attendance_pct)
      .filter((value): value is number => value !== null);

    return {
      students,
      average: averages.length
        ? averages.reduce((sum, value) => sum + value, 0) / averages.length
        : null,
      attendance: attendance.length
        ? attendance.reduce((sum, value) => sum + value, 0) / attendance.length
        : null,
    };
  }, [classes]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600">
            Biblioteca
          </div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight mt-1">
            Clases guardadas
          </h1>
          <p className="text-slate-500 mt-1">
            Consulta notas y asistencias sin volver a buscar los archivos originales.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar asignatura, grupo..."
              className="w-64 pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <Button variant="outline" onClick={onRefresh} disabled={loading}>
            Actualizar
          </Button>
          <Button onClick={onImport} className="gap-2">
            <UploadCloud size={17} />
            Importar
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {classes.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <SummaryCard icon={BookOpen} label="Clases" value={String(classes.length)} />
          <SummaryCard icon={Users} label="Estudiantes" value={String(totals.students)} />
          <SummaryCard
            icon={TrendingUp}
            label="Promedio final"
            value={fmtNumber(totals.average, 1)}
          />
          <SummaryCard
            icon={CalendarCheck}
            label="Asistencia media"
            value={fmtPercent(totals.attendance, 1)}
          />
        </div>
      )}

      {loading && classes.length === 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
          {[0, 1, 2].map((index) => (
            <Card key={index} className="h-56 animate-pulse bg-slate-100/70" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyLibrary hasClasses={classes.length > 0} onImport={onImport} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((item) => (
            <ClassCard
              key={item.class_group_id}
              item={item}
              onOpen={() => onOpen(item.class_group_id)}
              onDelete={() => onDelete(item.class_group_id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof BookOpen;
  label: string;
  value: string;
}) {
  return (
    <Card className="border-slate-200/80 shadow-sm">
      <CardContent className="p-4 flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
          <Icon size={19} />
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {label}
          </div>
          <div className="text-xl font-black text-slate-900">{value}</div>
        </div>
      </CardContent>
    </Card>
  );
}

function ClassCard({
  item,
  onOpen,
  onDelete,
}: {
  item: ClassListItem;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const handleDelete = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (
      window.confirm(
        `¿Eliminar la clase ${item.course_name} (${item.group_label})? Se borrarán sus notas y asistencias guardadas.`,
      )
    ) {
      onDelete();
    }
  };

  return (
    <Card
      onClick={onOpen}
      className="group cursor-pointer border-slate-200/80 shadow-sm hover:border-indigo-300 hover:shadow-lg transition-all"
    >
      <CardContent className="p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-200 shrink-0">
              <GraduationCap size={21} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 leading-tight line-clamp-2">
                {item.course_name}
              </h3>
              <div className="text-xs text-slate-500 mt-0.5">
                {item.course_code} · {item.period}
              </div>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-slate-300 hover:text-rose-600 hover:bg-rose-50 opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={handleDelete}
            title="Eliminar clase"
          >
            <Trash2 size={15} />
          </Button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Badge variant="secondary">{item.group_label}</Badge>
          {item.year_label && <Badge variant="outline">{item.year_label}</Badge>}
          {item.program_label && <Badge variant="info">{item.program_label}</Badge>}
        </div>

        <div className="grid grid-cols-4 gap-2 pt-1">
          <MiniStat label="Estud." value={String(item.student_count)} />
          <MiniStat label="Final" value={fmtNumber(item.average_final, 1)} />
          <MiniStat label="Aprob." value={String(item.approved_count)} />
          <MiniStat label="Asist." value={fmtPercent(item.attendance_pct, 0)} />
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <div className="text-[11px] text-slate-400">
            {item.partial_count} parcial{item.partial_count === 1 ? '' : 'es'} ·{' '}
            {item.last_import_at ? fmtDate(item.last_import_at) : 'Sin importaciones'}
          </div>
          <span className="text-xs font-bold text-indigo-600 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            Abrir <ArrowRight size={13} />
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </div>
      <div className="text-sm font-black text-slate-800">{value}</div>
    </div>
  );
}

function EmptyLibrary({
  hasClasses,
  onImport,
}: {
  hasClasses: boolean;
  onImport: () => void;
}) {
  return (
    <Card className="border-dashed border-2 border-slate-200 bg-white/60">
      <CardContent className="py-16 flex flex-col items-center text-center gap-4">
        <div className="h-16 w-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
          <BookOpen size={30} />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-900">
            {hasClasses ? 'No hay coincidencias' : 'Todavía no hay clases guardadas'}
          </h3>
          <p className="text-sm text-slate-500 mt-1 max-w-md">
            {hasClasses
              ? 'Prueba con otro nombre, código o grupo.'
              : 'Importa los archivos de notas y asistencia para guardarlos en la base local y consultarlos cuando quieras.'}
          </p>
        </div>
        {!hasClasses && (
          <Button onClick={onImport} className="gap-2">
            <UploadCloud size={17} />
            Importar archivos
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
