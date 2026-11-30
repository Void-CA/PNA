import { fmtNumber } from '@/shared/lib/format';
import { partialLabel } from '@/features/classes/lib/format';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import type { PartialSelection } from '../contracts/selection';

export function PartialSwitcher({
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
      valueLabel: fmtNumber(course.class.average_final, 1),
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
            <span className="block text-[10px] font-bold uppercase tracking-wider">
              {item.label}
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
          ? 'nota final = promedio de los dos parciales'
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
