import { Info } from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Card, CardContent } from '@/shared/ui/card';
import { fmtNumber, fmtPercent } from '@/shared/lib/format';
import type {
  ConsistencyBand,
  MetricNote,
  StudentConsistency,
} from '@/features/classes/contracts/analytics';

const BAND: Record<
  ConsistencyBand,
  { label: string; variant: 'success' | 'warning' | 'secondary' | 'outline' }
> = {
  stable: { label: 'Estable', variant: 'success' },
  moderate: { label: 'Moderada', variant: 'warning' },
  variable: { label: 'Variable', variant: 'secondary' },
  unknown: { label: 'Sin datos', variant: 'outline' },
};

const NOTE_LABELS: Partial<Record<MetricNote, string>> = {
  insufficient_sample: 'Menos de tres evaluaciones utilizables',
  low_coverage: 'Cobertura menor al 60% de las evaluaciones',
  max_inferred: 'Algún máximo se infirió por observación',
  max_unknown: 'Algún máximo no está disponible',
  zero_variance: 'Sin variación entre evaluaciones',
  ceiling: 'Al menos la mitad de las notas está en el máximo',
  floor: 'Al menos la mitad de las notas está en el mínimo',
  all_zero: 'Incluye una evaluación con todos los puntajes en cero',
  pending_evaluations: 'Hay evaluaciones pendientes: la consistencia es provisional',
  structure_unknown: 'No se declaró el total planificado del parcial',
};

export function StudentConsistencyCard({
  consistency,
}: {
  consistency: StudentConsistency | null;
}) {
  if (!consistency) {
    return (
      <Card>
        <CardContent className="p-[var(--card-pad)]">
          <div className="text-[length:var(--label-size)] font-bold uppercase tracking-wider text-slate-500">
            Consistencia del rendimiento
          </div>
          <p className="mt-2 text-sm text-slate-500">
            No hay suficientes evaluaciones para calcularla.
          </p>
        </CardContent>
      </Card>
    );
  }

  const band = BAND[consistency.band];
  const notes = consistency.notes
    .map((note) => NOTE_LABELS[note])
    .filter((label): label is string => Boolean(label));

  return (
    <Card>
      <CardContent className="p-[var(--card-pad)]">
        <div className="flex items-start justify-between gap-2">
          <div className="text-[length:var(--label-size)] font-bold uppercase tracking-wider text-slate-500">
            Consistencia del rendimiento
          </div>
          <div className="flex items-center gap-1.5">
            <Badge variant={band.variant} className="text-[10px]">
              {band.label}
            </Badge>
            {consistency.validity !== 'valid' && (
              <Badge variant="outline" className="text-[10px]">
                {consistency.validity === 'provisional'
                  ? 'Prov.'
                  : consistency.validity === 'insufficient'
                    ? 'Insuf.'
                    : 'N/A'}
              </Badge>
            )}
            {notes.length > 0 && (
              <span
                title={notes.join('. ')}
                aria-label={notes.join('. ')}
                className="inline-flex"
              >
                <Info size={13} className="shrink-0 text-slate-400" />
              </span>
            )}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <Metric label="Media" value={fmtPercent(consistency.mean_pct, 1)} />
          <Metric
            label="Desv. estándar"
            value={fmtNumber(consistency.sd_pct, 1)}
          />
          <Metric label="Rango" value={fmtPercent(consistency.range_pct, 1)} />
          <Metric
            label="Percentil"
            value={
              consistency.sd_percentile === null
                ? '—'
                : `P${fmtNumber(consistency.sd_percentile, 0)}`
            }
          />
        </div>

        <p className="mt-2 text-[11px] text-slate-500">
          {consistency.evaluations_used}/{consistency.instrument_count}{' '}
          evaluaciones utilizables ·{' '}
          {fmtPercent(consistency.coverage * 100, 0)} de cobertura
        </p>
      </CardContent>
    </Card>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-2.5 py-2">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="font-mono text-sm font-bold text-slate-800">{value}</div>
    </div>
  );
}
