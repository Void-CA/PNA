import { fmtNumber } from '@/shared/lib/format';
import { partialLabel } from '@/features/classes/lib/format';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import type { PartialInfo } from '../contracts/class';
import type { PartialSelection } from '../contracts/selection';

export function PartialSwitcher({
  course,
  partials,
  selected,
  onChange,
}: {
  course: NonNullable<ReturnType<typeof useClassData>['course']>;
  partials: PartialInfo[];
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
      label: partialLabel(1),
      valueLabel: fmtNumber(course.partial1?.class.overall_average, 1),
      disabled: !course.partial1 && !course.attendance1,
    },
    {
      value: 2,
      label: partialLabel(2),
      valueLabel: fmtNumber(course.partial2?.class.overall_average, 1),
      disabled: !course.partial2 && !course.attendance2,
    },
    {
      value: 'final',
      label: 'Final',
      valueLabel: course.class.finals_are_definitive
        ? fmtNumber(course.class.average_final, 1)
        : `${fmtNumber(course.class.average_final, 1)}*`,
      disabled: false,
    },
  ];

  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div
        className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
        role="group"
        aria-label="Parcial"
      >
        {items.map((item) => (
          <button
            key={String(item.value)}
            type="button"
            onClick={() => onChange(item.value)}
            disabled={item.disabled}
            aria-pressed={selected === item.value}
            className={`rounded-lg px-3 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
              selected === item.value
                ? 'bg-indigo-50 text-indigo-900 ring-1 ring-inset ring-indigo-200'
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
            } disabled:cursor-not-allowed disabled:opacity-35`}
          >
            <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
              {item.label}
              {typeof item.value === 'number' && (
                <PartialStatusBadge
                  info={partials.find(
                    (partial) => partial.ordinal === item.value,
                  )}
                />
              )}
            </span>
            <span className="block text-sm font-black leading-tight">
              {item.valueLabel}
            </span>
          </button>
        ))}
      </div>

      <div className="text-xs text-slate-500">
        {course.class.student_count} estudiantes ·{' '}
        {selected === 'final'
          ? course.class.finals_are_definitive
            ? 'nota final = promedio de los dos parciales'
            : 'promedio provisional: faltan parciales por cerrar'
          : partialSummary(course, partials, selected)}
      </div>
    </div>
  );
}

function PartialStatusBadge({ info }: { info: PartialInfo | undefined }) {
  if (!info) return null;
  const closed = info.status === 'closed';
  return (
    <span
      className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold tracking-wide ${
        closed
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-amber-200 bg-amber-50 text-amber-700'
      }`}
    >
      {closed ? 'Cerrado' : 'En curso'}
    </span>
  );
}

function partialSummary(
  course: NonNullable<ReturnType<typeof useClassData>['course']>,
  partials: PartialInfo[],
  selected: PartialSelection,
): string {
  const partial = selected === 1 ? course.partial1 : course.partial2;
  if (!partial) return partialLabel(selected === 2 ? 2 : 1);

  const info = partials.find((item) => item.ordinal === selected);
  const observed = partial.class.declared_total;
  if (info?.planned_total !== null && info?.planned_total !== undefined) {
    return `${fmtNumber(observed, 0)} / ${fmtNumber(
      info.planned_total,
      0,
    )} pts · ${info.status === 'closed' ? 'cerrado' : 'en curso'}`;
  }
  return `máximo ${fmtNumber(observed, 0)} pts`;
}

export function ClassSkeleton() {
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
