import type { EvaluationRole } from '@/features/classes/contracts/analytics';
import type { DistributionState } from '@/features/classes/lib/evaluationDistribution';
import { cn } from '@/shared/lib/utils';

export const DISTRIBUTION_STATE_LABELS: Record<DistributionState, string> = {
  no_numeric_data: 'Sin notas numéricas',
  all_zero: 'Todos en 0',
  max_unknown: 'Máximo desconocido',
  single_value: 'Valor único',
  insufficient: 'Muestra insuficiente',
  concentrated: 'Muy concentrada',
  valid: 'Distribución',
};

export const DISTRIBUTION_STATE_CLASSES: Record<DistributionState, string> = {
  no_numeric_data: 'bg-slate-100 text-slate-600',
  all_zero: 'bg-amber-100 text-amber-700',
  max_unknown: 'bg-amber-100 text-amber-700',
  single_value: 'bg-sky-100 text-sky-700',
  insufficient: 'bg-amber-100 text-amber-700',
  concentrated: 'bg-indigo-100 text-indigo-700',
  valid: 'bg-slate-100 text-slate-600',
};

export function DistributionStateBadge({
  state,
  role = 'instrument',
  className,
}: {
  state: DistributionState;
  role?: EvaluationRole;
  className?: string;
}) {
  if (role === 'component') {
    return (
      <span
        className={cn(
          'inline-flex shrink-0 items-center rounded-full bg-sky-100 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-700',
          className,
        )}
      >
        Componente
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide',
        DISTRIBUTION_STATE_CLASSES[state],
        className,
      )}
    >
      {DISTRIBUTION_STATE_LABELS[state]}
    </span>
  );
}
