const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2';

export const activeTabClass = `px-3 py-1.5 rounded-lg text-sm font-semibold bg-indigo-600 text-white ${focusRing}`;
export const inactiveTabClass = `px-3 py-1.5 rounded-lg text-sm font-semibold bg-white border border-slate-200 text-slate-600 ${focusRing}`;
export const selectorActiveClass = `px-2 py-1 rounded-md text-[11px] font-semibold bg-slate-900 text-white ${focusRing}`;
export const selectorInactiveClass = `px-2 py-1 rounded-md text-[11px] font-semibold text-slate-500 hover:text-slate-800 ${focusRing}`;

export function FilterButton({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
        active
          ? 'bg-slate-900 text-white'
          : 'bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-800'
      }`}
    >
      {label} <span className="opacity-60">{count}</span>
    </button>
  );
}
