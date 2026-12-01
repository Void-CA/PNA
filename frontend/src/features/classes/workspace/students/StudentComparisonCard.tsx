import { Card, CardContent } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { fmtNumber, fmtScore } from '@/shared/lib/format';
import { formatDelta } from '@/shared/lib/metrics';
import { PASSING_SCORE } from '@/features/classes/lib/risk';
import { buildStudentSituation } from './studentSituation';
import type { ComparisonCell, ComparisonTone } from './studentPartial';
import type { StudentPageData } from './useStudentPageData';

const TONE_CLASS: Record<ComparisonTone, string> = {
  positive: 'text-emerald-700',
  warning: 'text-amber-700',
  negative: 'text-rose-700',
  muted: 'text-slate-400',
};

export function StudentComparisonCard({ data }: { data: StudentPageData }) {
  const situation = buildStudentSituation(data.student, data.projection);
  const securedPass =
    situation.kind === 'projection' &&
    situation.needRemaining !== null &&
    situation.needRemaining <= 0;
  const finalValue =
    data.student.final_grade === null
      ? '—'
      : `${fmtScore(data.student.final_grade)} (${
          data.student.final_source === 'official' ? 'oficial' : 'calculada'
        }${data.student.final_is_definitive ? '' : ', provisional'})`;
  const deltaClass =
    data.delta === null
      ? 'text-slate-800'
      : data.delta > 0
        ? 'text-emerald-700'
        : data.delta < 0
          ? 'text-rose-700'
          : 'text-slate-800';

  return (
    <Card>
      <CardContent className="p-0">
        <div className="border-b border-slate-100 px-[var(--card-pad)] py-3">
          <h3 className="text-sm font-bold text-slate-900">
            Comparación de parciales
          </h3>
          <p className="text-[11px] text-slate-500">
            Métricas del mismo estudiante en cada parcial.
          </p>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Métrica</TableHead>
              <TableHead>Primer parcial</TableHead>
              <TableHead>Segundo parcial</TableHead>
              <TableHead>Cambio</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.comparison.rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="text-xs font-semibold text-slate-600">
                  {row.label}
                </TableCell>
                <TableCell>
                  <ComparisonCellView cell={row.first} />
                </TableCell>
                <TableCell>
                  <ComparisonCellView cell={row.second} />
                </TableCell>
                <TableCell>
                  <ComparisonChange cell={row.change} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div className="border-t border-slate-100 px-[var(--card-pad)] py-3">
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
            <FooterMetric label="Cierre" value={finalValue} />
            <FooterMetric
              label="Δ parciales"
              value={formatDelta(data.delta)}
              className={deltaClass}
            />
            {situation.kind === 'definitive' ? (
              <>
                <FooterMetric
                  label="Rank"
                  value={
                    data.rank === null ? '—' : `${data.rank} de ${data.finals.length}`
                  }
                />
                <FooterMetric
                  label="Percentil"
                  value={
                    data.percentile === null
                      ? '—'
                      : `${data.percentile.toFixed(0)}%`
                  }
                />
                <FooterMetric label="Mínimo" value={String(PASSING_SCORE)} />
              </>
            ) : securedPass ? (
              <FooterMetric label="Estado" value="Aprobado" />
            ) : (
              <>
                {situation.pending !== null && (
                  <FooterMetric
                    label="Por definir"
                    value={`${fmtNumber(situation.pending, 0)} pts`}
                  />
                )}
                {situation.lost !== null && (
                  <FooterMetric
                    label="Perdidos"
                    value={`${fmtNumber(situation.lost, 0)} pts`}
                  />
                )}
              </>
            )}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            El riesgo del segundo parcial se calcula con la nota acumulada
            cuando ya existe; si no, con el avance del parcial. Un guion
            significa que todavía no hay datos.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function ComparisonCellView({ cell }: { cell: ComparisonCell }) {
  return (
    <div>
      <div
        className={`text-xs font-semibold ${
          cell.tone ? TONE_CLASS[cell.tone] : 'text-slate-800'
        }`}
      >
        {cell.text}
      </div>
      {cell.hint && (
        <div className="text-[10px] text-slate-400">{cell.hint}</div>
      )}
    </div>
  );
}

function ComparisonChange({ cell }: { cell: ComparisonCell | null }) {
  if (!cell) {
    return <span className="text-xs text-slate-300">—</span>;
  }
  return <ComparisonCellView cell={cell} />;
}

function FooterMetric({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div>
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className={`font-mono text-sm font-bold ${className ?? 'text-slate-800'}`}>
        {value}
      </div>
    </div>
  );
}
