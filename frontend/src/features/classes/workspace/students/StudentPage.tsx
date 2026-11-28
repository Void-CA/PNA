import { useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Download,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { Progress } from '@/shared/ui/progress';
import { PageHeader } from '@/shared/components/PageHeader';
import { StatCard } from '@/shared/components/StatCard';
import { StudentProgressChart, type StudentProgressPoint } from '@/features/classes/workspace/students/StudentProgressChart';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { useToast } from '@/shared/context/ToastContext';
import { exportStudentPdf } from './export';
import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';
import {
  attendanceSymbol,
  classTitle,
  gradeValueScore,
  gradeValueText,
  needsLabel,
} from '@/features/classes/lib/format';
import {
  allowedAbsences,
  formatDelta,
  percentileOf,
} from '@/shared/lib/metrics';
import type { AttendanceAnalysis, AttendanceStudentSummary } from '@/features/classes/domain/attendance';
import type { CourseAnalysis } from '@/features/classes/domain/course';
import type { PartialAnalysis, StudentPartialSummary } from '@/features/classes/domain/gradebook';

export function StudentPage() {
  const { carnet = '' } = useParams();
  const { course, classId } = useClassData();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const query = location.search;
  const decodedCarnet = decodeURIComponent(carnet);

  const student = course?.students.find((item) => item.carnet === decodedCarnet) ?? null;
  const partial1 = course?.partial1?.students.find((item) => item.carnet === decodedCarnet) ?? null;
  const partial2 = course?.partial2?.students.find((item) => item.carnet === decodedCarnet) ?? null;
  const attendance1 = course?.attendance1?.students.find((item) => item.carnet === decodedCarnet) ?? null;
  const attendance2 = course?.attendance2?.students.find((item) => item.carnet === decodedCarnet) ?? null;

  const progress = useMemo(
    () => (course ? buildProgress(course, decodedCarnet) : []),
    [course, decodedCarnet],
  );
  const evaluationStats = useMemo(
    () => (course ? collectEvaluationStats(course, decodedCarnet) : null),
    [course, decodedCarnet],
  );
  const attendanceTotals = useMemo(
    () => combineAttendance(attendance1, attendance2),
    [attendance1, attendance2],
  );

  if (!course || !student) {
    return (
      <div>
        <PageHeader
          breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Estudiante' }]}
          title="Estudiante no encontrado"
          actions={
            <Button variant="outline" onClick={() => navigate(`/classes/${classId}/students${query}`)}>
              Volver a estudiantes
            </Button>
          }
        />
      </div>
    );
  }

  const finals = course.students
    .map((item) => item.final_grade)
    .filter((value): value is number => value !== null);
  const rank =
    student.final_grade === null
      ? null
      : [...course.students]
          .filter((item) => item.final_grade !== null)
          .sort((a, b) => (b.final_grade ?? 0) - (a.final_grade ?? 0))
          .findIndex((item) => item.carnet === student.carnet) + 1;
  const percentile =
    student.final_grade === null ? null : percentileOf(finals, student.final_grade);
  const delta =
    partial1 && partial2
      ? partial2.np - partial1.np
      : null;

  const siblings = [...course.students].sort((a, b) => a.name.localeCompare(b.name));
  const index = siblings.findIndex((item) => item.carnet === student.carnet);
  const previous = index > 0 ? siblings[index - 1] : null;
  const next = index >= 0 && index < siblings.length - 1 ? siblings[index + 1] : null;

  const allowed = attendanceTotals
    ? allowedAbsences(
        attendanceTotals.present,
        attendanceTotals.absent,
        attendanceTotals.justified,
        attendanceTotals.other,
      )
    : null;

  const goal = buildGoal(student);

  const saveReport = async () => {
    try {
      const saved = await exportStudentPdf(course, student.carnet);
      if (saved) toast.push('Reporte del estudiante generado');
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo generar el reporte',
        'error',
      );
    }
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[
          { label: 'Inicio', to: '/' },
          { label: classTitle(course.metadata), to: `/classes/${classId}${query}` },
          { label: 'Estudiantes', to: `/classes/${classId}/students${query}` },
          { label: student.name },
        ]}
        title={student.name}
        description={`${student.carnet}${student.program ? ` · ${student.program}` : ''}`}
        actions={
          <>
            <Button
              variant="outline"
              size="icon"
              disabled={!previous}
              title="Estudiante anterior"
              onClick={() =>
                previous &&
                navigate(
                  `/classes/${classId}/students/${encodeURIComponent(previous.carnet)}${query}`,
                )
              }
            >
              <ChevronLeft size={17} />
            </Button>
            <Button
              variant="outline"
              size="icon"
              disabled={!next}
              title="Estudiante siguiente"
              onClick={() =>
                next &&
                navigate(
                  `/classes/${classId}/students/${encodeURIComponent(next.carnet)}${query}`,
                )
              }
            >
              <ChevronRight size={17} />
            </Button>
            <Button onClick={saveReport} className="gap-2 bg-indigo-600 hover:bg-indigo-500">
              <Download size={15} />
              Reporte PDF
            </Button>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={TrendingUp} label="Nota final" value={fmtScore(student.final_grade)} />
        <StatCard icon={Users} label="Parcial 1" value={fmtScore(student.np1)} tone="blue" />
        <StatCard icon={Users} label="Parcial 2" value={fmtScore(student.np2)} tone="indigo" />
        <StatCard
          icon={CalendarCheck}
          label="Asistencia"
          value={fmtPercent(student.attendance_pct, 1)}
          tone="teal"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Card>
            <CardContent className="p-[var(--card-pad)]">
              <div className="mb-3 flex items-end justify-between">
                <div>
                  <h3 className="font-bold text-slate-900">Evolución del rendimiento</h3>
                  <p className="text-xs text-slate-500">
                    Porcentaje obtenido en cada evaluación frente al promedio de la clase.
                  </p>
                </div>
                <Badge variant="secondary">Línea 70%</Badge>
              </div>
              {progress.length > 0 ? (
                <StudentProgressChart data={progress} />
              ) : (
                <div className="py-10 text-center text-sm text-slate-500">
                  Sin evaluaciones aplicadas para graficar.
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <StudentGradesCard
              title="Parcial 1"
              partial={course.partial1}
              student={partial1}
            />
            <StudentGradesCard
              title="Parcial 2"
              partial={course.partial2}
              student={partial2}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <StudentAttendanceCard
              title="Asistencia P1"
              analysis={course.attendance1}
              student={attendance1}
            />
            <StudentAttendanceCard
              title="Asistencia P2"
              analysis={course.attendance2}
              student={attendance2}
            />
          </div>
        </div>

        <div className="space-y-4">
          <Card className={`border-l-4 ${goal.border}`}>
            <CardContent className="p-[var(--card-pad)]">
              <div className="flex items-center gap-2 text-[length:var(--label-size)] font-bold uppercase tracking-wider text-slate-400">
                <Target size={14} /> Meta de aprobación
              </div>
              <div className="mt-2 flex items-center gap-2">
                <span className="text-3xl font-black text-slate-900">{goal.value}</span>
                <Badge variant={goal.badge}>{goal.label}</Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">{goal.hint}</p>
              {goal.margin !== null && (
                <div className="mt-3">
                  <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                    <span>Margen en el P2</span>
                    <span>{fmtNumber(goal.margin, 0)} pts</span>
                  </div>
                  <Progress value={Math.max(0, Math.min(100, goal.margin))} />
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-[var(--card-pad)]">
              <h3 className="font-bold text-slate-900 mb-3">Insights</h3>
              <div className="space-y-2.5 text-sm">
                <InsightRow
                  label="Rank en la clase"
                  value={rank ? `${rank} de ${finals.length}` : '—'}
                />
                <InsightRow
                  label="Percentil final"
                  value={percentile === null ? '—' : `${percentile.toFixed(0)}%`}
                />
                <InsightRow
                  label="Cambio P1 → P2"
                  value={formatDelta(delta)}
                  tone={delta === null ? undefined : delta >= 0 ? 'emerald' : 'rose'}
                />
                <InsightRow
                  label="Mejor evaluación"
                  value={
                    evaluationStats?.best
                      ? `${evaluationStats.best.name} (${evaluationStats.best.pct.toFixed(0)}%)`
                      : '—'
                  }
                />
                <InsightRow
                  label="Evaluación más baja"
                  value={
                    evaluationStats?.worst
                      ? `${evaluationStats.worst.name} (${evaluationStats.worst.pct.toFixed(0)}%)`
                      : '—'
                  }
                />
                <InsightRow
                  label="Entregas faltantes"
                  value={String(evaluationStats?.missing ?? 0)}
                  tone={evaluationStats?.missing ? 'amber' : undefined}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-[var(--card-pad)]">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900">Asistencia</h3>
                <Badge variant={student.attendance_pct !== null && student.attendance_pct < 75 ? 'destructive' : 'success'}>
                  {fmtPercent(student.attendance_pct, 1)}
                </Badge>
              </div>
              {attendanceTotals ? (
                <>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <MiniCount label="Presente" value={attendanceTotals.present} tone="emerald" />
                    <MiniCount label="Ausente" value={attendanceTotals.absent} tone="rose" />
                    <MiniCount label="Justificado" value={attendanceTotals.justified} tone="amber" />
                  </div>
                  {allowed && (
                    <div className={`mt-3 rounded-lg px-3 py-2 text-xs ${allowed.remaining >= 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
                      {allowed.remaining >= 0
                        ? `Puede faltar a ${allowed.remaining} sesión${allowed.remaining === 1 ? '' : 'es'} más y mantener 75%.`
                        : `Ya está por debajo del 75% por ${Math.abs(allowed.remaining)} sesión${Math.abs(allowed.remaining) === 1 ? '' : 'es'}.`}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-slate-500 mt-3">Sin datos de asistencia.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function buildProgress(course: CourseAnalysis, carnet: string): StudentProgressPoint[] {
  const points: StudentProgressPoint[] = [];
  for (const [ordinal, partial] of [
    [1, course.partial1],
    [2, course.partial2],
  ] as const) {
    if (!partial) continue;
    const student = partial.students.find((item) => item.carnet === carnet);
    if (!student) continue;
    partial.evaluations.forEach((evaluation, index) => {
      if (!evaluation.applied) return;
      const score = gradeValueScore(student.grades[index]);
      if (score === null) return;
      const max = evaluation.max_score ?? 100;
      points.push({
        label: `P${ordinal} · ${shortName(evaluation.name)}`,
        partial: ordinal,
        score: max > 0 ? (score / max) * 100 : 0,
        classAverage:
          evaluation.average !== null && max > 0
            ? (evaluation.average / max) * 100
            : null,
      });
    });
  }
  return points;
}

function collectEvaluationStats(course: CourseAnalysis, carnet: string) {
  const items: { name: string; pct: number }[] = [];
  let missing = 0;

  for (const [ordinal, partial] of [
    [1, course.partial1],
    [2, course.partial2],
  ] as const) {
    if (!partial) continue;
    const student = partial.students.find((item) => item.carnet === carnet);
    if (!student) continue;
    partial.evaluations.forEach((evaluation, index) => {
      if (!evaluation.applied) return;
      const score = gradeValueScore(student.grades[index]);
      const max = evaluation.max_score;
      if (score === null) {
        missing += 1;
        return;
      }
      const denominator = max && max > 0 ? max : 100;
      items.push({
        name: `P${ordinal} · ${evaluation.name}`,
        pct: (score / denominator) * 100,
      });
    });
  }

  const best = items.reduce<{ name: string; pct: number } | null>(
    (current, item) => (!current || item.pct > current.pct ? item : current),
    null,
  );
  const worst = items.reduce<{ name: string; pct: number } | null>(
    (current, item) => (!current || item.pct < current.pct ? item : current),
    null,
  );

  return { best, worst, missing };
}

function combineAttendance(
  first: AttendanceStudentSummary | null,
  second: AttendanceStudentSummary | null,
) {
  if (!first && !second) return null;
  let present = 0;
  let absent = 0;
  let justified = 0;
  let other = 0;
  for (const item of [first, second]) {
    if (!item) continue;
    present += item.present;
    absent += item.absent;
    justified += item.justified;
    other += item.other;
  }
  return { present, absent, justified, other };
}

function buildGoal(student: CourseAnalysis['students'][number]) {
  if (student.final_grade !== null) {
    const approved = student.final_grade >= 70;
    return {
      value: fmtScore(student.final_grade),
      label: approved ? 'Aprobado' : 'Reprobado',
      badge: approved ? ('success' as const) : ('destructive' as const),
      hint: approved
        ? 'La nota final alcanzó el mínimo de 70.'
        : 'La nota final no alcanzó el mínimo de 70.',
      margin: null,
      border: approved ? 'border-l-emerald-500' : 'border-l-rose-500',
    };
  }

  if (student.np1 !== null) {
    if (!student.mathematically_possible) {
      return {
        value: '—',
        label: 'Sin posibilidad',
        badge: 'destructive' as const,
        hint: `Necesitaría ${fmtNumber(student.points_needed_in_p2 ?? 0, 0)} puntos en el P2 y el máximo es 100.`,
        margin: 0,
        border: 'border-l-rose-500',
      };
    }

    const needed = student.points_needed_in_p2 ?? 0;
    return {
      value: needsLabel(needed),
      label: 'Para el P2',
      badge: 'warning' as const,
      hint: `Con ${fmtScore(student.np1)} en el P1, necesita ${fmtNumber(needed, 0)} puntos en el P2 para llegar a 70.`,
      margin: 100 - needed,
      border: 'border-l-amber-500',
    };
  }

  return {
    value: '—',
    label: 'Sin notas',
    badge: 'secondary' as const,
    hint: 'Todavía no hay notas de parcial para calcular la meta.',
    margin: null,
    border: 'border-l-slate-300',
  };
}

function StudentGradesCard({
  title,
  partial,
  student,
}: {
  title: string;
  partial: PartialAnalysis | null;
  student: StudentPartialSummary | null;
}) {
  if (!partial || !student) {
    return (
      <Card>
        <CardContent className="p-[var(--card-pad)] text-sm text-slate-500">
          {title}: sin notas.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-0">
        <div className="flex items-center justify-between border-b border-slate-100 px-[var(--card-pad)] py-3">
          <div>
            <div className="text-sm font-bold text-slate-900">{title}</div>
            <div className="text-[11px] text-slate-400">
              NP {fmtScore(student.np)} de {fmtScore(partial.class.declared_total)}
            </div>
          </div>
          <Badge variant="secondary">{student.status === 'InProgress' ? 'En curso' : `${fmtNumber(student.progress_pct, 0)}%`}</Badge>
        </div>
        <div className="divide-y divide-slate-100">
          {partial.evaluations.map((evaluation, index) => {
            const grade = student.grades[index];
            const max = evaluation.max_score;
            const applied = evaluation.applied;
            return (
              <div key={evaluation.id} className="flex items-center justify-between gap-2 px-[var(--card-pad)] py-2">
                <div className="min-w-0">
                  <div className={`truncate text-sm ${applied ? 'text-slate-700' : 'text-slate-400'}`}>
                    {evaluation.name}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Prom. {fmtNumber(evaluation.average, 1)}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className={`text-sm font-bold ${applied ? 'text-slate-800' : 'text-slate-400'}`}>
                    {gradeValueText(grade)}
                  </div>
                  {max !== null && applied && (
                    <div className="text-[10px] text-slate-400">/ {fmtScore(max)}</div>
                  )}
                  {!applied && <div className="text-[10px] text-amber-600">Pendiente</div>}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function StudentAttendanceCard({
  title,
  analysis,
  student,
}: {
  title: string;
  analysis: AttendanceAnalysis | null;
  student: AttendanceStudentSummary | null;
}) {
  if (!analysis || !student) {
    return (
      <Card>
        <CardContent className="p-[var(--card-pad)] text-sm text-slate-500">
          {title}: sin datos.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-0">
        <div className="flex items-center justify-between border-b border-slate-100 px-[var(--card-pad)] py-3">
          <div className="text-sm font-bold text-slate-900">{title}</div>
          <Badge variant={student.pct !== null && student.pct < 75 ? 'destructive' : 'success'}>
            {fmtPercent(student.pct, 1)}
          </Badge>
        </div>
        <div className="grid max-h-64 grid-cols-1 gap-0 overflow-auto">
          {analysis.sessions.map((session, index) => {
            const state = student.states[index];
            return (
              <div
                key={`${session.position}-${session.label}`}
                className="flex items-center justify-between border-b border-slate-50 px-[var(--card-pad)] py-1.5 text-xs last:border-0"
              >
                <span className="text-slate-600">{session.label}</span>
                <span
                  className={`font-bold ${
                    state === 'present'
                      ? 'text-emerald-700'
                      : state === 'absent'
                        ? 'text-rose-700'
                        : state === 'justified'
                          ? 'text-amber-700'
                          : 'text-slate-300'
                  }`}
                >
                  {attendanceSymbol(state) || '—'}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function InsightRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'emerald' | 'rose' | 'amber';
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-xs text-slate-500">{label}</span>
      <span
        className={`text-right text-xs font-semibold ${
          tone === 'emerald'
            ? 'text-emerald-700'
            : tone === 'rose'
              ? 'text-rose-700'
              : tone === 'amber'
                ? 'text-amber-700'
                : 'text-slate-800'
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function MiniCount({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'emerald' | 'rose' | 'amber';
}) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-700',
    rose: 'bg-rose-50 text-rose-700',
    amber: 'bg-amber-50 text-amber-700',
  };
  return (
    <div className={`rounded-lg px-2 py-1.5 ${tones[tone]}`}>
      <div className="text-[10px] font-bold uppercase tracking-wider opacity-70">
        {label}
      </div>
      <div className="text-base font-black">{value}</div>
    </div>
  );
}

function shortName(name: string): string {
  return name.length > 12 ? `${name.slice(0, 10)}…` : name;
}
