import { cn } from '@/shared/lib/utils';

export function Progress({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const safe = Math.min(100, Math.max(0, value));
  return (
    <div className={cn('w-full h-2 rounded-full bg-slate-200 overflow-hidden', className)}>
      <div
        className="h-full rounded-full bg-indigo-600 transition-all"
        style={{ width: `${safe}%` }}
      />
    </div>
  );
}
