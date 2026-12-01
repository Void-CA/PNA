import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { fmtNumber, fmtPercent } from '@/shared/lib/format';
import type {
  ExamAnalytics,
  ExamSource,
  MetricNote,
  Validity,
} from '@/features/classes/contracts/analytics';

const SOURCE_LABEL: Record<ExamSource, string> = {
  evaluation: 'Instrumento',
  aggregate: 'Agregado oficial',
  both: 'Instrumento + agregado',
};

const VALIDITY_LABEL: Record<Validity, string> = {
  valid: 'Válida',
  provisional: 'Provisional',
  insufficient: 'Insuficiente',
  not_applicable: 'No aplica',
};

const VALIDITY_VARIANT: Record<
  Validity,
  'success' | 'warning' | 'secondary' | 'outline'
> = {
  valid: 'success',
  provisional: 'warning',
  insufficient: 'secondary',
  not_applicable: 'outline',
};

const NOTE_LABEL: Partial<Record<MetricNote, string>> = {
  exam_without_instrument:
    'Solo se dispone del agregado oficial; no hay detalle del instrumento.',
  low_coverage: 'Participación menor al 60% del grupo.',
  insufficient_sample: 'Muestra insuficiente para interpretar la asociación.',
  all_zero:
    'Todos los puntajes del examen están en cero: es probable que aún no se haya aplicado.',
  structure_unknown: 'No se pudo determinar la escala del examen.',
};

export function ExamAnalyticsCard({ exam }: { exam: ExamAnalytics }) {
  const association = exam.association;
  const gap = exam.gap_pct;
  const gapLabel =
    gap === null
      ? '—'
      : `${gap > 0 ? '+' : ''}${fmtPercent(gap, 1)}`;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle>Examen del parcial</CardTitle>
          <Badge variant="info">{SOURCE_LABEL[exam.source]}</Badge>
          <Badge variant={VALIDITY_VARIANT[exam.validity]}>
            {VALIDITY_LABEL[exam.validity]}
          </Badge>
        </div>
        <p className="text-xs text-slate-500">
          El examen es el checkpoint integrador del parcial. La brecha compara su
          resultado con el promedio ponderado de las evaluaciones ordinarias; una
          brecha negativa indica que el examen quedó por debajo del ordinario. No
          mide cobertura curricular ni representatividad.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Peso" value={formatWeight(exam.weight)} />
          <Metric label="Promedio del examen" value={fmtPercent(exam.mean_pct, 1)} />
          <Metric
            label="Participación"
            value={fmtPercent(exam.coverage * 100, 0)}
            detail={`n=${exam.evaluated_count}`}
          />
          <Metric
            label="Brecha vs ordinario"
            value={gapLabel}
            detail={
              exam.ordinary_mean_pct === null
                ? 'Sin composite ordinario'
                : `Ordinario ${fmtPercent(exam.ordinary_mean_pct, 1)}`
            }
          />
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs text-slate-600">
          <div>
            <span className="font-semibold text-slate-800">Asociación con lo ordinario:</span>{' '}
            {!association || association.rho === null
              ? 'No calculable'
              : `ρ = ${association.rho.toFixed(2)}${
                  association.ci_low !== null && association.ci_high !== null
                    ? ` [${association.ci_low.toFixed(2)}, ${association.ci_high.toFixed(2)}]`
                    : ''
                } · n=${association.n}`}
          </div>
          {exam.official_mean !== null && (
            <div className="mt-1">
              <span className="font-semibold text-slate-800">Agregado oficial:</span>{' '}
              {fmtNumber(exam.official_mean, 1)}
              {exam.weight !== null ? ` / ${fmtNumber(exam.weight, 0)} pts` : ''}
            </div>
          )}
        </div>

        {exam.notes.length > 0 && (
          <ul className="space-y-1 text-xs text-slate-500">
            {exam.notes.map((note) => (
              <li key={note}>· {NOTE_LABEL[note] ?? note}</li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function Metric({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 px-3 py-2">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="mt-0.5 font-mono text-lg font-semibold text-slate-800">
        {value}
      </div>
      {detail && <div className="text-[10px] text-slate-400">{detail}</div>}
    </div>
  );
}

function formatWeight(weight: number | null): string {
  return weight === null ? '—' : `${fmtNumber(weight, 0)} pts`;
}
