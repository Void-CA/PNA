import type { ReactNode } from 'react';

export const activeTabClass =
  'px-3 py-1.5 rounded-lg text-sm font-semibold bg-indigo-600 text-white';
export const inactiveTabClass =
  'px-3 py-1.5 rounded-lg text-sm font-semibold bg-white border border-slate-200 text-slate-600';
export const selectorActiveClass =
  'px-2 py-1 rounded-md text-[11px] font-semibold bg-slate-900 text-white';
export const selectorInactiveClass =
  'px-2 py-1 rounded-md text-[11px] font-semibold text-slate-500 hover:text-slate-800';

export function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'emerald' | 'rose' | 'amber' | 'slate';
}) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-700',
    rose: 'bg-rose-50 text-rose-700',
    amber: 'bg-amber-50 text-amber-700',
    slate: 'bg-slate-50 text-slate-600',
  };
  return (
    <div className={`rounded-lg px-3 py-2 ${tones[tone]}`}>
      <div className="text-[9px] font-bold uppercase tracking-wider opacity-70">
        {label}
      </div>
      <div className="text-lg font-black">{value}</div>
    </div>
  );
}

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

export function StateButton({
  active,
  onClick,
  disabled,
  label,
  tone,
  children,
}: {
  active: boolean;
  onClick: () => void;
  disabled: boolean;
  label: string;
  tone: 'emerald' | 'rose' | 'amber' | 'slate';
  children: ReactNode;
}) {
  const tones = {
    emerald: active
      ? 'bg-emerald-600 text-white border-emerald-600'
      : 'border-slate-200 text-emerald-700 hover:bg-emerald-50',
    rose: active
      ? 'bg-rose-600 text-white border-rose-600'
      : 'border-slate-200 text-rose-700 hover:bg-rose-50',
    amber: active
      ? 'bg-amber-500 text-white border-amber-500'
      : 'border-slate-200 text-amber-700 hover:bg-amber-50',
    slate: active
      ? 'bg-slate-700 text-white border-slate-700'
      : 'border-slate-200 text-slate-400 hover:bg-slate-50',
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`h-7 w-7 rounded-md border text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${tones[tone]}`}
    >
      {children}
    </button>
  );
}

export function IconButton({
  title,
  onClick,
  children,
  danger = false,
}: {
  title: string;
  onClick: () => void;
  children: ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`h-5 w-5 rounded flex items-center justify-center ${
        danger
          ? 'text-rose-400 hover:bg-rose-50 hover:text-rose-600'
          : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
      }`}
    >
      {children}
    </button>
  );
}
