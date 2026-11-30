import { Link } from 'react-router-dom';

export function BigStat({
  label,
  value,
  tone,
  to,
}: {
  label: string;
  value: number;
  tone: 'emerald' | 'rose' | 'slate';
  to?: string;
}) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-800',
    rose: 'bg-rose-50 text-rose-800',
    slate: 'bg-slate-50 text-slate-700',
  };
  const body = (
    <>
      <div className="text-2xl font-black">{value}</div>
      <div className="text-[10px] font-bold uppercase tracking-wider opacity-70">
        {label}
      </div>
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        aria-label={`Ver estudiantes: ${label}`}
        className={`group block rounded-xl px-3 py-4 transition-shadow hover:ring-2 hover:ring-indigo-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${tones[tone]}`}
      >
        {body}
      </Link>
    );
  }

  return <div className={`rounded-xl px-3 py-4 ${tones[tone]}`}>{body}</div>;
}

export function EmptyData({ text }: { text: string }) {
  return (
    <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 text-center text-xs text-slate-500">
      {text}
    </div>
  );
}
