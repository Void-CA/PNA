import { fmtNumber } from '@/shared/lib/format';
import { partialLabel } from '@/features/classes/lib/format';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import type { ClassInconsistency, PartialInfo } from '../contracts/class';
import type { PartialSelection } from '../contracts/selection';

export function PartialSwitcher({
  course,
  partials,
  selected,
  inconsistencies,
  onChange,
}: {
  course: NonNullable<ReturnType<typeof useClassData>['course']>;
  partials: PartialInfo[];
  selected: PartialSelection;
  inconsistencies: ClassInconsistency[];
  onChange: (value: PartialSelection) => void;
}) {
  const items: {
    value: 1 | 2;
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
  ];

  return (
    <div className="mb-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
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
              </span>
              <span className="block text-sm font-black leading-tight">
                {item.valueLabel}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span>
            {course.class.student_count} estudiantes ·{' '}
            {selected === 'final'
              ? course.class.finals_are_definitive
                ? 'resultado final: promedio de los dos parciales'
                : 'vista final: promedio provisional'
              : partialSummary(course, partials, selected)}
          </span>
          <button
            type="button"
            onClick={() =>
              onChange(
                selected === 'final'
                  ? partials.find((partial) => partial.ordinal === 2)
                      ?.status === 'open'
                    ? 2
                    : 1
                  : 'final',
              )
            }
            className="font-semibold text-indigo-700 transition-colors hover:text-indigo-900"
          >
            {selected === 'final' ? 'Volver a parciales' : 'Resumen final →'}
          </button>
        </div>
      </div>

      {inconsistencies.map((item) => (
        <p key={item.code} className="text-xs text-amber-700">
          {item.message}
        </p>
      ))}
    </div>
  );
}

function partialSummary(
  course: NonNullable<ReturnType<typeof useClassData>['course']>,
  partials: PartialInfo[],
  selected: 1 | 2 | 'final',
): string {
  if (selected === 'final') {
    return course.class.finals_are_definitive
      ? 'Resultado final: promedio de los dos parciales'
      : 'Vista final: promedio provisional';
  }

  const partial = selected === 1 ? course.partial1 : course.partial2;
  if (!partial) return partialLabel(selected === 2 ? 2 : 1);

  const info = partials.find((item) => item.ordinal === selected);
  if (!info) return `100 pts esperados`;

  const observed = info.observed_total ?? partial.class.declared_total;
  const pending = info.pending_total;
  const status =
    info.status === 'closed'
      ? info.status_reason === 'exam'
        ? 'cerrado por examen'
        : 'cerrado'
      : 'en curso (sin examen)';

  const points =
    pending !== null
      ? `${fmtNumber(observed, 0)} / ${fmtNumber(info.expected_total, 0)} pts · ${fmtNumber(pending, 0)} pendientes`
      : `${fmtNumber(observed, 0)} pts registrados`;

  return `${points} · ${status}`;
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
