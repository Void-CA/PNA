import { Link } from 'react-router-dom';
import { ArrowUpRight, type LucideIcon } from 'lucide-react';

import { Card, CardContent } from '@/shared/ui/card';

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  tone?: 'indigo' | 'blue' | 'emerald' | 'amber' | 'teal' | 'rose' | 'slate';
  /** Ruta de la fuente de la información. Convierte la card en un enlace. */
  to?: string;
  /** Acción local alternativa a `to` (por ejemplo, cambiar de pestaña). */
  onClick?: () => void;
  /** Etiqueta accesible cuando el texto visible no describe el destino. */
  ariaLabel?: string;
}

const TONES: Record<NonNullable<StatCardProps['tone']>, string> = {
  indigo: 'bg-indigo-50 text-indigo-600',
  blue: 'bg-blue-50 text-blue-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  teal: 'bg-teal-50 text-teal-600',
  rose: 'bg-rose-50 text-rose-600',
  slate: 'bg-slate-100 text-slate-500',
};

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = 'indigo',
  to,
  onClick,
  ariaLabel,
}: StatCardProps) {
  const interactive = !!to || !!onClick;

  const body = (
    <CardContent className="p-[var(--card-pad)]">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[length:var(--label-size)] font-bold uppercase leading-tight tracking-wider text-slate-500">
          {label}
        </div>
        <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${TONES[tone]}`}>
          <Icon size={14} />
        </div>
      </div>
      <div className="mt-1 flex items-end justify-between gap-2">
        <div className="text-2xl font-black text-slate-900 numeric">{value}</div>
        {interactive && (
          <ArrowUpRight
            size={14}
            aria-hidden
            className="mb-1 shrink-0 text-slate-300 transition-colors group-hover:text-indigo-500"
          />
        )}
      </div>
      {hint && <div className="mt-0.5 text-[11px] text-slate-500">{hint}</div>}
    </CardContent>
  );

  if (to) {
    return (
      <Card className="group shadow-sm transition-all hover:border-indigo-300 hover:shadow-md">
        <Link
          to={to}
          aria-label={ariaLabel ?? `${label}: ${value}`}
          className="block rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
        >
          {body}
        </Link>
      </Card>
    );
  }

  if (onClick) {
    return (
      <Card className="group shadow-sm transition-all hover:border-indigo-300 hover:shadow-md">
        <button
          type="button"
          onClick={onClick}
          aria-label={ariaLabel ?? `${label}: ${value}`}
          className="block w-full rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
        >
          {body}
        </button>
      </Card>
    );
  }

  return <Card className="shadow-sm">{body}</Card>;
}
