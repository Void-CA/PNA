import { ArrowDown, ArrowUp, ArrowUpDown, X } from 'lucide-react';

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
        className="rounded-full p-0.5 transition-colors hover:bg-indigo-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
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
  direction,
}: {
  label: string;
  onClick: () => void;
  center?: boolean;
  /** Dirección activa; `undefined` significa que la columna no está ordenada. */
  direction?: 'asc' | 'desc';
}) {
  const active = direction !== undefined;
  const Icon = active ? (direction === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={
        active ? `Cambiar orden de ${label}` : `Ordenar por ${label}`
      }
      className={`flex w-full items-center gap-1 rounded-md px-1 py-0.5 text-[11px] font-bold uppercase tracking-wider transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
        center ? 'justify-center' : 'justify-start'
      } ${active ? 'text-indigo-700' : 'text-slate-500 hover:text-slate-900'}`}
    >
      {label}
      <Icon
        size={11}
        aria-hidden
        className={active ? undefined : 'text-slate-400'}
      />
    </button>
  );
}
