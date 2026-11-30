import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

import type { AcademicRisk } from '@/features/classes/lib/risk';

export function riskTone(
  risk: AcademicRisk,
): 'emerald' | 'rose' | 'amber' | undefined {
  if (risk === 'on_track') return 'emerald';
  if (risk === 'attention') return 'amber';
  if (risk === 'at_risk' || risk === 'high_risk') return 'rose';
  return undefined;
}

export function InsightRow({
  label,
  value,
  tone,
  to,
}: {
  label: string;
  value: string;
  tone?: 'emerald' | 'rose' | 'amber';
  to?: string;
}) {
  const valueClass = `text-right text-xs font-semibold ${
    tone === 'emerald'
      ? 'text-emerald-700'
      : tone === 'rose'
        ? 'text-rose-700'
        : tone === 'amber'
          ? 'text-amber-700'
          : 'text-slate-800'
  }`;

  if (to) {
    return (
      <Link
        to={to}
        className="group -mx-1 flex items-start justify-between gap-3 rounded-md px-1 py-0.5 transition-colors hover:bg-indigo-50/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <span className="text-xs text-slate-500">{label}</span>
        <span className={`inline-flex items-center gap-1 ${valueClass}`}>
          {value}
          <ArrowUpRight
            size={11}
            aria-hidden
            className="text-slate-300 transition-colors group-hover:text-indigo-500"
          />
        </span>
      </Link>
    );
  }

  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-xs text-slate-500">{label}</span>
      <span className={valueClass}>{value}</span>
    </div>
  );
}
