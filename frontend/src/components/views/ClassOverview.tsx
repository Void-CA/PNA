import { useMemo } from 'react';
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
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  TrendingUp,
  Users,
} from 'lucide-react';

import { Badge } from '../ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import {
  fmtNumber,
  fmtPercent,
  fmtScore,
  needsLabel,
  statusLabel,
  statusVariant,
} from '../../lib/format';
import type {
  AcademicStatus,
  AttendanceAnalysis,
  CourseAnalysis,
  PartialAnalysis,
} from '../../types/domain';

interface ClassOverviewProps {
  course: CourseAnalysis;
  partial: 1 | 2 | 'final';
}

const STATUS_COLORS: Record<string, string> = {
  Approved: '#10b981',
  OnTrack: '#3b82f6',
  Warning: '#f59e0b',
  Critical: '#f43f5e',
  Failed: '#334155',
  InProgress: '#94a3b8',
};

export function ClassOverview({ course, partial }: ClassOverviewProps) {
  const analysis = partial === 1 ? course.partial1 : partial === 2 ? course.partial2 : null;
  const attendance = partial === 1 ? course.attendance1 : partial === 2 ? course.attendance2 : null;

  if (partial === 'final') {
    return <FinalOverview course={course} />;
  }

  if (!analysis) {
    return (
      <EmptyPanel
        title={`Parcial ${partial} sin datos`}
        text="Importa las notas de este parcial para ver el resumen."
      />
    );
  }

  return <PartialOverview course={course} analysis={analysis} attendance={attendance} />;
}

function PartialOverview({
  course,
  analysis,
  attendance,
}: {
  course: CourseAnalysis;
  analysis: PartialAnalysis;
  attendance: AttendanceAnalysis | null;
}) {
  const applied = analysis.evaluations.filter((evaluation) => evaluation.applied).length;
  const distribution = useMemo(
    () =>
      bucketize(
        analysis.students.map((student) => student.np),
        analysis.class.declared_total,
      ),
    [analysis],
  );
  const statusData = useMemo(
    () => [
      { name: 'Aprobados', value: analysis.class.approved_count, status: 'Approved' },
      { name: 'Buenos', value: analysis.class.on_track_count, status: 'OnTrack' },
      { name: 'Advertencia', value: analysis.class.warning_count, status: 'Warning' },
      { name: 'Críticos', value: analysis.class.critical_count, status: 'Critical' },
      { name: 'Sin posibilidad', value: analysis.class.failed_count, status: 'Failed' },
      { name: 'En curso', value: analysis.class.in_progress_count, status: 'InProgress' },
    ],
    [analysis],
  );
  const evaluationData = useMemo(
    () =>
      analysis.evaluations
        .filter((evaluation) => evaluation.applied)
        .map((evaluation) => ({
          name: shortName(evaluation.name),
          promedio: evaluation.average ?? 0,
          max: evaluation.max_score ?? 0,
        })),
    [analysis],
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <KpiCard
          icon={Users}
          label="Estudiantes"
          value={String(analysis.class.student_count)}
          hint={`${applied} de ${analysis.class.evaluation_count} evaluaciones`}
          tone="indigo"
        />
        <KpiCard
          icon={TrendingUp}
          label="Promedio NP"
          value={fmtNumber(analysis.class.overall_average, 1)}
          hint={`sobre ${fmtScore(analysis.class.declared_total)} pts`}
          tone="blue"
        />
        <KpiCard
          icon={CheckCircle2}
          label="Aprobando"
          value={String(analysis.class.approved_count + analysis.class.on_track_count)}
          hint="aprobados + buenos"
          tone="emerald"
        />
        <KpiCard
          icon={AlertTriangle}
          label="En riesgo"
          value={String(analysis.class.warning_count + analysis.class.critical_count)}
          hint="advertencia + crítico"
          tone="amber"
        />
        <KpiCard
          icon={CalendarCheck}
          label="Asistencia"
          value={fmtPercent(attendance?.class.overall_pct, 1)}
          hint={
            attendance
              ? `${attendance.class.held_sessions} sesiones`
              : 'sin datos de asistencia'
          }
          tone="teal"
        />
      </div>

      <div className="grid lg:grid-cols-7 gap-5">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Distribución del parcial</CardTitle>
            <p className="text-xs text-slate-500">
              Porcentaje de avance de cada estudiante sobre los puntos evaluados.
            </p>
          </CardHeader>
          <CardContent>
            <Histogram data={distribution} color="#4f46e5" />
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Estados del parcial</CardTitle>
            <p className="text-xs text-slate-500">
              Clasificación provisional según el avance actual.
            </p>
          </CardHeader>
          <CardContent>
            <StatusChart data={statusData} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Promedio por evaluación</CardTitle>
          <p className="text-xs text-slate-500">
            Puntos promedio obtenidos frente al máximo posible de cada evaluación.
          </p>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={evaluationData} margin={{ top: 8, right: 16, left: 0, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-20} dy={8} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="promedio" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <RiskList
        title="Estudiantes que necesitan atención"
        students={analysis.students
          .filter((student) => student.status === 'Critical' || student.status === 'Failed')
          .slice(0, 8)}
        mode="partial"
        maxScore={analysis.class.declared_total}
      />

      <div className="text-xs text-slate-400">
        Parcial {partialNumber(course, analysis)} · máximo evaluado{' '}
        {fmtScore(analysis.class.declared_total)} puntos · promedio de clase{' '}
        {fmtNumber(analysis.class.overall_average, 1)}
      </div>
    </div>
  );
}

function FinalOverview({ course }: { course: CourseAnalysis }) {
  const distribution = useMemo(
    () =>
      bucketize(
        course.students
          .map((student) => student.final_grade)
          .filter((value): value is number => value !== null),
        100,
      ),
    [course],
  );

  const statusData = useMemo(() => {
    const counts = new Map<string, number>();
    course.students.forEach((student) => {
      counts.set(student.status, (counts.get(student.status) ?? 0) + 1);
    });
    return Array.from(counts.entries()).map(([status, value]) => ({
      name: statusLabel(status as AcademicStatus),
      value,
      status,
    }));
  }, [course]);

  const attendancePct = useMemo(
    () => combinedAttendance(course),
    [course],
  );

  const comparison = [
    {
      name: 'Parcial 1',
      promedio: course.partial1?.class.overall_average ?? 0,
    },
    {
      name: 'Parcial 2',
      promedio: course.partial2?.class.overall_average ?? 0,
    },
    {
      name: 'Final',
      promedio: course.class.average_final ?? 0,
    },
  ];

  const atRisk = course.students
    .filter((student) => student.passed === false || student.status === 'Critical')
    .sort((a, b) => (a.final_grade ?? 0) - (b.final_grade ?? 0))
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <KpiCard
          icon={Users}
          label="Estudiantes"
          value={String(course.class.student_count)}
          hint={`${course.class.partial1_students} en P1 · ${course.class.partial2_students} en P2`}
          tone="indigo"
        />
        <KpiCard
          icon={TrendingUp}
          label="Promedio final"
          value={fmtNumber(course.class.average_final, 1)}
          hint="NP1 + NP2 / 2"
          tone="blue"
        />
        <KpiCard
          icon={CheckCircle2}
          label="Aprobados"
          value={String(course.class.approved_count)}
          hint="nota final ≥ 70"
          tone="emerald"
        />
        <KpiCard
          icon={AlertTriangle}
          label="Reprobados"
          value={String(course.class.failed_count)}
          hint={`${course.class.in_progress_count} en curso`}
          tone="rose"
        />
        <KpiCard
          icon={CalendarCheck}
          label="Asistencia"
          value={fmtPercent(attendancePct, 1)}
          hint="ambos parciales"
          tone="teal"
        />
      </div>

      <div className="grid lg:grid-cols-7 gap-5">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Distribución de la nota final</CardTitle>
            <p className="text-xs text-slate-500">Rangos de 0 a 100 puntos.</p>
          </CardHeader>
          <CardContent>
            <Histogram data={distribution} color="#0ea5e9" />
          </CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Estados del curso</CardTitle>
            <p className="text-xs text-slate-500">Aprobado si la nota final llega a 70.</p>
          </CardHeader>
          <CardContent>
            <StatusChart data={statusData} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Comparativa de parciales</CardTitle>
          <p className="text-xs text-slate-500">
            La nota final se calcula como el promedio de NP1 y NP2.
          </p>
        </CardHeader>
        <CardContent>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparison} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="promedio" fill="#4f46e5" radius={[6, 6, 0, 0]}>
                  {comparison.map((entry, index) => (
                    <Cell
                      key={entry.name}
                      fill={index === 2 ? '#0ea5e9' : '#6366f1'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <RiskList title="Prioridad de atención" students={atRisk} mode="final" maxScore={100} />
    </div>
  );
}

function RiskList({
  title,
  students,
  mode,
  maxScore,
}: {
  title: string;
  maxScore: number;
  students:
    | {
        carnet: string;
        name: string;
        np: number;
        status: AcademicStatus;
        points_needed_in_p2: number;
      }[]
    | {
        carnet: string;
        name: string;
        final_grade: number | null;
        status: AcademicStatus;
        points_needed_in_p2: number | null;
      }[];
  mode: 'partial' | 'final';
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {students.length === 0 ? (
          <div className="text-sm text-slate-500">Sin estudiantes en riesgo.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {students.map((student) => {
              const isFinal = mode === 'final';
              const score = isFinal
                ? (student as { final_grade: number | null }).final_grade
                : (student as { np: number }).np;
              const needed = student.points_needed_in_p2;
              return (
                <div
                  key={student.carnet}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-800 truncate">
                      {student.name}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      {student.carnet}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {!isFinal && needed !== undefined && needed !== null && (
                      <span className="text-xs text-slate-500">
                        P2: {needsLabel(needed)}
                      </span>
                    )}
                    <span className="text-sm font-black text-slate-800">
                      {fmtScore(score)}/{fmtScore(maxScore)}
                    </span>
                    <Badge variant={statusVariant(student.status)}>
                      {mode === 'partial' && student.status === 'Failed'
                        ? 'Sin posibilidad'
                        : statusLabel(student.status)}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Histogram({ data, color }: { data: { label: string; count: number }[]; color: string }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
          <Tooltip />
          <Bar dataKey="count" fill={color} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function StatusChart({ data }: { data: { name: string; value: number; status: string }[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="name"
            width={92}
            tick={{ fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip />
          <Bar dataKey="value" radius={[0, 4, 4, 0]}>
            {data.map((entry) => (
              <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? '#94a3b8'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  hint?: string;
  tone: 'indigo' | 'blue' | 'emerald' | 'amber' | 'rose' | 'teal';
}) {
  const tones: Record<typeof tone, string> = {
    indigo: 'bg-indigo-50 text-indigo-600',
    blue: 'bg-blue-50 text-blue-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
    teal: 'bg-teal-50 text-teal-600',
  };

  return (
    <Card className="shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
            {label}
          </div>
          <div className={`h-7 w-7 rounded-lg flex items-center justify-center ${tones[tone]}`}>
            <Icon size={14} />
          </div>
        </div>
        <div className="text-2xl font-black text-slate-900 mt-1">{value}</div>
        {hint && <div className="text-[10px] text-slate-400 mt-0.5">{hint}</div>}
      </CardContent>
    </Card>
  );
}

function bucketize(values: number[], max: number): { label: string; count: number }[] {
  const ranges = [
    { label: '0-50', min: 0, max: 50 },
    { label: '50-60', min: 50, max: 60 },
    { label: '60-70', min: 60, max: 70 },
    { label: '70-80', min: 70, max: 80 },
    { label: '80-90', min: 80, max: 90 },
    { label: '90-100', min: 90, max: 100.0001 },
  ];

  const percentages = values.map((value) => (max > 0 ? (value / max) * 100 : 0));
  return ranges.map((range) => ({
    label: range.label,
    count: percentages.filter((value) => value >= range.min && value < range.max).length,
  }));
}

function combinedAttendance(course: CourseAnalysis): number | null {
  let present = 0;
  let recorded = 0;
  for (const analysis of [course.attendance1, course.attendance2]) {
    if (!analysis) continue;
    for (const student of analysis.students) {
      present += student.present;
      recorded += student.present + student.absent + student.justified + student.other;
    }
  }
  return recorded > 0 ? (present / recorded) * 100 : null;
}

function shortName(name: string): string {
  return name.length > 14 ? `${name.slice(0, 12)}…` : name;
}

function partialNumber(course: CourseAnalysis, analysis: PartialAnalysis): string {
  if (course.partial1 === analysis) return '1';
  if (course.partial2 === analysis) return '2';
  return '?';
}

function EmptyPanel({ title, text }: { title: string; text: string }) {
  return (
    <Card className="border-dashed">
      <CardContent className="py-16 text-center">
        <FolderPlaceholder />
        <h3 className="text-lg font-bold text-slate-800 mt-4">{title}</h3>
        <p className="text-sm text-slate-500 mt-1">{text}</p>
      </CardContent>
    </Card>
  );
}

function FolderPlaceholder() {
  return (
    <div className="mx-auto h-14 w-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
      <ClipboardList size={26} />
    </div>
  );
}
