import type { LucideIcon } from 'lucide-react';

import { Card, CardContent } from '@/shared/ui/card';

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  tone?: 'indigo' | 'blue' | 'emerald' | 'amber' | 'teal' | 'rose';
}

const TONES: Record<NonNullable<StatCardProps['tone']>, string> = {
  indigo: 'bg-indigo-50 text-indigo-600',
  blue: 'bg-blue-50 text-blue-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  teal: 'bg-teal-50 text-teal-600',
  rose: 'bg-rose-50 text-rose-600',
};

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = 'indigo',
}: StatCardProps) {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-[var(--card-pad)]">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[length:var(--label-size)] font-bold uppercase tracking-wider text-slate-400">
            {label}
          </div>
          <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${TONES[tone]}`}>
            <Icon size={14} />
          </div>
        </div>
        <div className="mt-1 text-2xl font-black text-slate-900 numeric">{value}</div>
        {hint && <div className="mt-0.5 text-[11px] text-slate-400">{hint}</div>}
      </CardContent>
    </Card>
  );
}
