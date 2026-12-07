export type PartialPerformanceLevel =
  | 'excellent'
  | 'good'
  | 'medium'
  | 'low'
  | 'very_low'
  | 'no_data';

export const PERFORMANCE_LEVEL_LABELS: Record<
  PartialPerformanceLevel,
  string
> = {
  excellent: 'Excelente',
  good: 'Bueno',
  medium: 'Medio',
  low: 'Bajo',
  very_low: 'Muy Bajo',
  no_data: 'Sin datos',
};

export const PERFORMANCE_LEVEL_ORDER: Record<PartialPerformanceLevel, number> = {
  excellent: 5,
  good: 4,
  medium: 3,
  low: 2,
  very_low: 1,
  no_data: 0,
};

export const PERFORMANCE_LEVEL_BADGE_CLASSES: Record<
  PartialPerformanceLevel,
  string
> = {
  excellent: 'border-emerald-200 bg-emerald-100 text-emerald-900',
  good: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  medium: 'border-amber-200 bg-amber-50 text-amber-800',
  low: 'border-orange-200 bg-orange-50 text-orange-800',
  very_low: 'border-rose-200 bg-rose-50 text-rose-700',
  no_data: 'border-slate-200 bg-slate-50 text-slate-500',
};

export const PERFORMANCE_LEVEL_HINTS: Record<PartialPerformanceLevel, string> = {
  excellent: 'Pierde menos del 15% de los puntos disponibles.',
  good: 'Pierde entre 15% y menos del 30% de los puntos disponibles.',
  medium: 'Pierde entre 30% y menos del 35% de los puntos disponibles.',
  low: 'Pierde entre 35% y menos del 40% de los puntos disponibles.',
  very_low: 'Pierde 40% o más de los puntos disponibles.',
  no_data: 'Sin evaluaciones aplicadas o sin notas para este parcial.',
};

export function performanceLevelLabel(level: PartialPerformanceLevel): string {
  return PERFORMANCE_LEVEL_LABELS[level];
}
