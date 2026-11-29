export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle];
  return (sorted[middle - 1] + sorted[middle]) / 2;
}

export function stdDev(values: number[]): number | null {
  if (values.length < 2) return null;
  const average = mean(values);
  if (average === null) return null;
  const variance =
    values.reduce((sum, value) => sum + (value - average) ** 2, 0) /
    (values.length - 1);
  return Math.sqrt(variance);
}

export function minMax(values: number[]): { min: number; max: number } | null {
  if (values.length === 0) return null;
  return {
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

export function percentileOf(values: number[], target: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = sorted.findIndex((value) => value >= target);
  if (index < 0) return 100;
  return (index / Math.max(1, sorted.length - 1)) * 100;
}

export function pearson(
  pairs: { x: number; y: number }[],
): { r: number; n: number } | null {
  if (pairs.length < 3) return null;
  const meanX = mean(pairs.map((pair) => pair.x));
  const meanY = mean(pairs.map((pair) => pair.y));
  if (meanX === null || meanY === null) return null;

  let numerator = 0;
  let denominatorX = 0;
  let denominatorY = 0;

  for (const pair of pairs) {
    const dx = pair.x - meanX;
    const dy = pair.y - meanY;
    numerator += dx * dy;
    denominatorX += dx * dx;
    denominatorY += dy * dy;
  }

  const denominator = Math.sqrt(denominatorX * denominatorY);
  if (denominator === 0) return null;
  return { r: numerator / denominator, n: pairs.length };
}

export function allowedAbsences(
  present: number,
  absent: number,
  justified: number,
  other: number,
): { allowed: number; remaining: number; current: number } {
  const recorded = present + absent + justified + other;
  // El derecho a examen se conserva con 80% de asistencia por parcial.
  const allowed = Math.floor(recorded * 0.2);
  const current = absent + justified + other;
  return { allowed, remaining: allowed - current, current };
}

export function formatDelta(delta: number | null): string {
  if (delta === null) return '—';
  const rounded = Number(delta.toFixed(1));
  if (rounded === 0) return 'Sin cambio';
  return `${rounded > 0 ? '+' : ''}${rounded}`;
}
