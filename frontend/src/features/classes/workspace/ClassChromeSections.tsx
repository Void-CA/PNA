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
          {selected === 'final' && (
            <span>
              {course.class.finals_are_definitive
                ? 'Resultado final · promedio de los dos parciales'
                : course.class.average_final !== null
                  ? 'Resultado provisional · promedio acumulado'
                  : 'Resultado provisional · falta un parcial'}
            </span>
          )}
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
            {selected === 'final' ? 'Volver a parciales' : 'Ver resumen final'}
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
