import { useMemo } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  ChevronRight,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  ListOrdered,
  Percent,
  TrendingUp,
  Users,
} from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { PageHeader } from '@/shared/components/PageHeader';
import { StatCard } from '@/shared/components/StatCard';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { useToast } from '@/shared/context/ToastContext';
import { exportEvaluationCsv, exportEvaluationPdf } from './export';
import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';
import { classTitle, gradeValueScore, gradeValueText } from '@/features/classes/lib/format';
import { mean, median, stdDev } from '@/shared/lib/metrics';
import { classOverviewPath, studentPath } from '@/features/classes/lib/paths';
import type { PartialAnalysis } from '@/features/classes/contracts/gradebook';

export function EvaluationPage() {
  const { evaluationId = '' } = useParams();
  const { course, classId, selectedPartial } = useClassData();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const ordinal: 1 | 2 = selectedPartial === 2 ? 2 : 1;
  const partial = course
    ? ordinal === 1
      ? course.partial1
      : course.partial2
    : null;
  const evaluation =
    partial?.evaluations.find(
      (item) => item.id === decodeURIComponent(evaluationId),
    ) ?? null;

  const rows = useMemo(
    () => (partial && evaluation ? buildRows(partial, evaluation) : []),
    [partial, evaluation],
  );
  const scores = rows
    .map((row) => row.pct)
    .filter((value): value is number => value !== null);
  const average = evaluation?.average ?? mean(scores);
  const medianValue = median(scores);
  const deviation = stdDev(scores);
  const delivery =
    evaluation && partial
      ? (evaluation.evaluated_count / Math.max(1, partial.students.length)) * 100
      : null;
  const passRate = scores.length
    ? (scores.filter((value) => value >= 60).length / scores.length) * 100
    : null;
  const distribution = buildDistribution(scores);

  if (!course || !partial || !evaluation) {
    return (
      <div>
        <PageHeader
          breadcrumbs={[
            { label: 'Inicio', to: '/' },
            { label: 'Evaluación' },
          ]}
          title="Evaluación no encontrada"
          actions={
            <Button
              variant="outline"
              onClick={() => navigate(`/classes/${classId}/evaluations`)}
            >
              Volver a evaluaciones
            </Button>
          }
        />
      </div>
    );
  }

  const exportCsv = async () => {
    try {
      const saved = await exportEvaluationCsv(course, ordinal, evaluation.id);
      if (saved) toast.push('CSV de la evaluación generado');
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo exportar',
        'error',
      );
    }
  };

  const exportPdf = async () => {
    try {
      const saved = await exportEvaluationPdf(course, ordinal, evaluation.id);
      if (saved) toast.push('Reporte de la evaluación generado');
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo exportar',
        'error',
      );
    }
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[
          { label: 'Inicio', to: '/' },
          { label: classTitle(course.metadata), to: `/classes/${classId}${location.search}` },
          {
            label: `Parcial ${ordinal}`,
            to: `/classes/${classId}/evaluations?partial=${ordinal}`,
          },
          { label: evaluation.name },
        ]}
        title={evaluation.name}
        description={`Parcial ${ordinal} · ${evaluation.applied ? 'Aplicada' : 'Pendiente de aplicar'}`}
        actions={
          <>
            <Button
              variant="outline"
              className="gap-2"
              onClick={() =>
                navigate(`/classes/${classId}/evaluations?partial=${ordinal}`)
              }
            >
              <ArrowLeft size={15} /> Evaluaciones
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button className="gap-2 bg-indigo-600 hover:bg-indigo-500">
                  <Download size={15} /> Exportar
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={exportPdf}>
                  <FileText size={14} /> Reporte PDF
                </DropdownMenuItem>
                <DropdownMenuItem onClick={exportCsv}>
                  <FileSpreadsheet size={14} /> Datos CSV
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard icon={TrendingUp} label="Promedio" value={fmtNumber(average, 2)} />
        <StatCard icon={ListOrdered} label="Mediana" value={fmtNumber(medianValue, 2)} tone="blue" />
        <StatCard icon={Users} label="Entregas" value={fmtPercent(delivery, 0)} tone="indigo" />
        <StatCard icon={Percent} label="Aprobación ≥60%" value={fmtPercent(passRate, 1)} tone="emerald" />
        <StatCard icon={ClipboardList} label="Desviación" value={fmtNumber(deviation, 2)} tone="amber" />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardContent className="p-[var(--card-pad)]">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-900">Distribución de notas</h3>
                <p className="text-xs text-slate-500">
                  Porcentaje de la nota máxima obtenida por cada estudiante.
                </p>
              </div>
              <Badge variant="secondary">Máx. {fmtScore(evaluation.max_score)}</Badge>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={distribution} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {distribution.map((entry) => (
                      <Cell
                        key={entry.label}
                        fill={entry.label === '90-100%' ? '#0ea5e9' : '#6366f1'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardContent className="p-[var(--card-pad)]">
              <h3 className="font-bold text-slate-900">Comparación</h3>
              <div className="mt-3 space-y-2 text-sm">
                <ComparisonRow
                  label="Promedio de la evaluación"
                  value={fmtNumber(average, 2)}
                />
                <ComparisonRow
                  label="Promedio del parcial"
                  value={fmtNumber(partial.class.overall_average, 2)}
                  to={classOverviewPath(classId, { partial: ordinal })}
                />
                <ComparisonRow
                  label="Estudiantes evaluados"
                  value={`${evaluation.evaluated_count} de ${partial.students.length}`}
                />
                <ComparisonRow
                  label="Sin nota"
                  value={String(evaluation.missing_count)}
                />
                <ComparisonRow
                  label="Sobre el promedio"
                  value={String(rows.filter((row) => row.aboveAverage).length)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-[var(--card-pad)]">
              <h3 className="font-bold text-slate-900">Lectura rápida</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                {evaluation.applied
                  ? passRate === null
                    ? 'No hay notas suficientes para calcular la tasa de aprobación.'
                    : passRate >= 80
                      ? 'La mayoría del grupo alcanzó al menos el 60% de la evaluación.'
                      : passRate >= 50
                        ? 'Aproximadamente la mitad del grupo alcanzó el 60% de la evaluación.'
                        : 'Menos de la mitad del grupo alcanzó el 60% de la evaluación.'
                  : 'La evaluación aún no tiene notas. Cuando se aplique, aquí verás su distribución y ranking.'}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="mt-5">
        <CardContent className="p-0">
          <div className="flex items-center justify-between border-b border-slate-100 px-[var(--card-pad)] py-3">
            <h3 className="font-bold text-slate-900">Ranking de estudiantes</h3>
            <Badge variant="secondary">{rows.length} estudiantes</Badge>
          </div>
          <div className="max-h-[520px] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-white">
                <TableRow>
                  <TableHead>Estudiante</TableHead>
                  <TableHead className="text-right">Nota</TableHead>
                  <TableHead className="text-right">%</TableHead>
                  <TableHead className="text-right">vs promedio</TableHead>
                  <TableHead className="w-8" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow
                    key={row.carnet}
                    role="link"
                    tabIndex={0}
                    aria-label={`Abrir ficha de ${row.name}`}
                    onClick={() =>
                      navigate(
                        studentPath(classId, row.carnet, { partial: ordinal }),
                      )
                    }
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        navigate(
                          studentPath(classId, row.carnet, { partial: ordinal }),
                        );
                      }
                    }}
                    className="group cursor-pointer hover:bg-indigo-50/40"
                  >
                    <TableCell>
                      <div className="font-semibold text-slate-800">{row.name}</div>
                      <div className="font-mono text-[10px] text-slate-400">{row.carnet}</div>
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold text-slate-700">
                      {row.text}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {row.pct === null ? '—' : fmtPercent(row.pct, 1)}
                    </TableCell>
                    <TableCell className="text-right">
                      {row.pct === null ? (
                        <Badge variant="secondary">Sin nota</Badge>
                      ) : (
                        <Badge variant={row.aboveAverage ? 'success' : 'secondary'}>
                          {row.aboveAverage ? '≥ promedio' : '< promedio'}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <ChevronRight
                        size={15}
                        className="ml-auto text-slate-300 transition-colors group-hover:text-indigo-500"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function buildRows(partial: PartialAnalysis, evaluation: { position: number; max_score: number | null; average: number | null }) {
  const rows = partial.students.map((student) => {
    const grade = student.grades[evaluation.position];
    const score = gradeValueScore(grade);
    const max = evaluation.max_score ?? 100;
    const pct = score !== null && max > 0 ? (score / max) * 100 : null;
    const averagePct =
      evaluation.average !== null && max > 0
        ? (evaluation.average / max) * 100
        : null;
    return {
      carnet: student.carnet,
      name: student.name,
      text: gradeValueText(grade),
      pct,
      aboveAverage: pct !== null && averagePct !== null ? pct >= averagePct : false,
    };
  });

  return rows.sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1));
}

function buildDistribution(scores: number[]) {
  const ranges = [
    { label: '0-50%', min: 0, max: 50 },
    { label: '50-60%', min: 50, max: 60 },
    { label: '60-70%', min: 60, max: 70 },
    { label: '70-80%', min: 70, max: 80 },
    { label: '80-90%', min: 80, max: 90 },
    { label: '90-100%', min: 90, max: 100.0001 },
  ];
  return ranges.map((range) => ({
    label: range.label,
    count: scores.filter((value) => value >= range.min && value < range.max).length,
  }));
}

function ComparisonRow({
  label,
  value,
  to,
}: {
  label: string;
  value: string;
  to?: string;
}) {
  if (to) {
    return (
      <Link
        to={to}
        className="group flex items-center justify-between gap-3 rounded-md px-1 py-0.5 transition-colors hover:bg-indigo-50/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <span className="text-xs text-slate-500">{label}</span>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800">
          {value}
          <ChevronRight
            size={12}
            className="text-slate-300 transition-colors group-hover:text-indigo-500"
          />
        </span>
      </Link>
    );
  }

  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-slate-500">{label}</span>
      <span className="text-xs font-semibold text-slate-800">{value}</span>
    </div>
  );
}
