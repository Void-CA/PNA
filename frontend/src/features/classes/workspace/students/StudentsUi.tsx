import { ArrowUpDown, X } from 'lucide-react';

export function FilterChip({
  label,
  onClear,
}: {
  label: string;
  onClear: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
      {label}
      <button
        type="button"
        onClick={onClear}
        aria-label={`Quitar filtro ${label}`}
        className="rounded-full p-0.5 transition-colors hover:bg-indigo-100"
      >
        <X size={11} />
      </button>
    </span>
  );
}

export function SortButton({
  label,
  onClick,
  center = false,
}: {
  label: string;
  onClick: () => void;
  center?: boolean;
}) {
  return (
    <button
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className={`flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-900 ${
        center ? 'justify-center w-full' : ''
      }`}
    >
      {label} <ArrowUpDown size={11} />
    </button>
  );
}
