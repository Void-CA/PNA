import { useMemo } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Download,
  ShieldCheck,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';

import { Alert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { Progress } from '@/shared/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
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
  ATTENDANCE_MIN_PCT,
  academicRiskBorder,
  academicRiskClass,
  academicRiskFromFinal,
  academicRiskFromPercent,
  academicRiskLabel,
  academicRiskText,
  attendanceRightClass,
  attendanceRightFromPct,
  attendanceRightLabel,
  attendanceRightShortLabel,
  attendanceRightText,
  type AcademicRisk,
  type AttendanceRight,
} from '@/features/classes/lib/risk';
import { allowedAbsences, formatDelta, percentileOf } from '@/shared/lib/metrics';
import {
  evaluationPath,
  studentsPath,
} from '@/features/classes/lib/paths';
import type { AttendanceAnalysis, AttendanceStudentSummary } from '@/features/classes/domain/attendance';
import type { CourseAnalysis } from '@/features/classes/domain/course';
import type { PartialAnalysis, StudentPartialSummary } from '@/features/classes/domain/gradebook';

type StudentTab = 'summary' | 'grades' | 'attendance';

export function StudentPage() {
  const { carnet = '' } = useParams();
  const { course, classId, selectedPartial } = useClassData();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const query = location.search;
  const decodedCarnet = decodeURIComponent(carnet);

  const tabParam = searchParams.get('tab');
  const tab: StudentTab =
    tabParam === 'grades' || tabParam === 'attendance' ? tabParam : 'summary';

  const tabLink = (value: StudentTab) => {
    const next = new URLSearchParams(searchParams);
    if (value === 'summary') next.delete('tab');
    else next.set('tab', value);
    const search = next.toString();
    return `${location.pathname}${search ? `?${search}` : ''}`;
  };

  const setTab = (value: StudentTab) => {
    const next = new URLSearchParams(searchParams);
    if (value === 'summary') next.delete('tab');
    else next.set('tab', value);
    setSearchParams(next, { replace: true });
  };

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
  const delta = partial1 && partial2 ? partial2.np - partial1.np : null;

  const siblings = [...course.students].sort((a, b) => a.name.localeCompare(b.name));
  const index = siblings.findIndex((item) => item.carnet === student.carnet);
  const previous = index > 0 ? siblings[index - 1] : null;
  const next = index >= 0 && index < siblings.length - 1 ? siblings[index + 1] : null;

  const p1Risk =
    partial1 && partial1.status !== 'InProgress'
      ? academicRiskFromPercent(partial1.progress_pct)
      : 'no_data';
  const finalRisk = academicRiskFromFinal(student.final_grade);
  const selectedRisk = selectedPartial === 1 ? p1Risk : finalRisk;
  const selectedRiskTitle =
    selectedPartial === 1 ? 'Parcial 1' : 'Nota final acumulada';
  const selectedRiskHint =
    selectedPartial === 1
      ? partial1 && partial1.status !== 'InProgress'
        ? `NP ${fmtScore(partial1.np)} de ${fmtScore(course.partial1?.class.declared_total)} · ${fmtPercent(partial1.progress_pct, 1)} del máximo evaluado.`
        : 'Todavía no hay notas aplicadas en el parcial 1.'
      : student.final_grade !== null
        ? `Nota final ${fmtScore(student.final_grade)} · mínimo 70. Se calcula como (NP1 + NP2) / 2.`
        : 'La nota final necesita notas de ambos parciales.';

  const right1 = attendanceRightFromPct(attendance1?.pct);
  const right2 = attendanceRightFromPct(attendance2?.pct);
  const knownRights = [right1, right2].filter((right) => right !== 'no_data');
  const preservedRights = knownRights.filter((right) => right === 'preserved').length;
  const rightsTone = knownRights.some((right) => right === 'lost')
    ? 'rose'
    : knownRights.length > 0
      ? 'teal'
      : 'indigo';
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

      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as StudentTab)}
        className="space-y-5"
      >
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="summary">Resumen</TabsTrigger>
          <TabsTrigger value="grades">Notas</TabsTrigger>
          <TabsTrigger value="attendance">Asistencia</TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              icon={TrendingUp}
              label="Nota final"
              value={fmtScore(student.final_grade)}
              to={tabLink('grades')}
            />
            <StatCard
              icon={Users}
              label="Parcial 1"
              value={fmtScore(student.np1)}
              tone="blue"
              to={tabLink('grades')}
            />
            <StatCard
              icon={Users}
              label="Parcial 2"
              value={fmtScore(student.np2)}
              tone="indigo"
              to={tabLink('grades')}
            />
            <StatCard
              icon={CalendarCheck}
              label="Derecho a examen"
              value={knownRights.length > 0 ? `${preservedRights}/${knownRights.length}` : '—'}
              hint={`parciales con ≥${ATTENDANCE_MIN_PCT}%`}
              tone={rightsTone}
              to={tabLink('attendance')}
            />
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            <div className="space-y-5 xl:col-span-2">
              <div className="grid gap-4 md:grid-cols-2">
                <Card className={`border-l-4 ${academicRiskBorder(selectedRisk)}`}>
                  <CardContent className="p-[var(--card-pad)]">
                    <div className="flex items-center gap-2 text-[length:var(--label-size)] font-bold uppercase tracking-wider text-slate-400">
                      <Target size={14} /> Riesgo académico · {selectedRiskTitle}
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <span
                        className={`text-2xl font-black ${academicRiskText(selectedRisk)}`}
                      >
                        {academicRiskLabel(selectedRisk)}
                      </span>
                      <Badge
                        variant="outline"
                        className={academicRiskClass(selectedRisk)}
                      >
                        {academicRiskLabel(selectedRisk)}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {selectedRiskHint}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <RiskPill
                        label="Parcial 1"
                        risk={p1Risk}
                        detail={
                          partial1
                            ? `${fmtPercent(partial1.progress_pct, 0)}`
                            : 'Sin datos'
                        }
                      />
                      <RiskPill
                        label="Final"
                        risk={finalRisk}
                        detail={
                          student.final_grade !== null
                            ? fmtScore(student.final_grade)
                            : 'Sin datos'
                        }
                      />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-[var(--card-pad)]">
                    <div className="flex items-center gap-2 text-[length:var(--label-size)] font-bold uppercase tracking-wider text-slate-400">
                      <ShieldCheck size={14} /> Derecho a examen
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Se conserva con {ATTENDANCE_MIN_PCT}% o más en cada parcial.
                    </p>
                    <div className="mt-3 space-y-2">
                      <AttendanceRightRow
                        label="Parcial 1"
                        pct={attendance1?.pct}
                        right={right1}
                      />
                      <AttendanceRightRow
                        label="Parcial 2"
                        pct={attendance2?.pct}
                        right={right2}
                      />
                    </div>
                    {knownRights.length === 0 && (
                      <p className="mt-3 text-xs text-slate-400">
                        Todavía no hay asistencia registrada.
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>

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
            </div>

            <div className="space-y-4">
              <Card className={`border-l-4 ${goal.border}`}>
                <CardContent className="p-[var(--card-pad)]">
                  <div className="flex items-center gap-2 text-[length:var(--label-size)] font-bold uppercase tracking-wider text-slate-400">
                    <Target size={14} /> {student.final_grade !== null ? 'Resultado del curso' : 'Proyección al final'}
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
                      to={studentsPath(classId, {
                        partial: selectedPartial,
                        sort: 'final',
                        dir: 'desc',
                      })}
                    />
                    <InsightRow
                      label="Percentil final"
                      value={percentile === null ? '—' : `${percentile.toFixed(0)}%`}
                      to={studentsPath(classId, {
                        partial: selectedPartial,
                        sort: 'final',
                        dir: 'desc',
                      })}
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
                      to={
                        evaluationStats?.best
                          ? evaluationPath(classId, evaluationStats.best.id, {
                              partial: evaluationStats.best.partial,
                            })
                          : undefined
                      }
                    />
                    <InsightRow
                      label="Evaluación más baja"
                      value={
                        evaluationStats?.worst
                          ? `${evaluationStats.worst.name} (${evaluationStats.worst.pct.toFixed(0)}%)`
                          : '—'
                      }
                      to={
                        evaluationStats?.worst
                          ? evaluationPath(classId, evaluationStats.worst.id, {
                              partial: evaluationStats.worst.partial,
                            })
                          : undefined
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
            </div>
          </div>
        </TabsContent>

        <TabsContent value="grades" className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <StudentGradesCard
              classId={classId}
              ordinal={1}
              title="Parcial 1"
              partial={course.partial1}
              student={partial1}
            />
            <StudentGradesCard
              classId={classId}
              ordinal={2}
              title="Parcial 2"
              partial={course.partial2}
              student={partial2}
            />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Card className={`border-l-4 ${goal.border}`}>
              <CardContent className="p-[var(--card-pad)]">
                <div className="flex items-center gap-2 text-[length:var(--label-size)] font-bold uppercase tracking-wider text-slate-400">
                  <Target size={14} /> {student.final_grade !== null ? 'Resultado del curso' : 'Proyección al final'}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-3xl font-black text-slate-900">{goal.value}</span>
                  <Badge variant={goal.badge}>{goal.label}</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">{goal.hint}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-[var(--card-pad)]">
                <h3 className="font-bold text-slate-900 mb-3">Lectura de notas</h3>
                <div className="space-y-2.5 text-sm">
                  <InsightRow
                    label="Riesgo P1"
                    value={academicRiskLabel(p1Risk)}
                    tone={riskTone(p1Risk)}
                  />
                  <InsightRow
                    label="Riesgo final"
                    value={academicRiskLabel(finalRisk)}
                    tone={riskTone(finalRisk)}
                  />
                  <InsightRow
                    label="Mejor evaluación"
                    value={
                      evaluationStats?.best
                        ? `${evaluationStats.best.name} (${evaluationStats.best.pct.toFixed(0)}%)`
                        : '—'
                    }
                    to={
                      evaluationStats?.best
                        ? evaluationPath(classId, evaluationStats.best.id, {
                            partial: evaluationStats.best.partial,
                          })
                        : undefined
                    }
                  />
                  <InsightRow
                    label="Evaluación más baja"
                    value={
                      evaluationStats?.worst
                        ? `${evaluationStats.worst.name} (${evaluationStats.worst.pct.toFixed(0)}%)`
                        : '—'
                    }
                    to={
                      evaluationStats?.worst
                        ? evaluationPath(classId, evaluationStats.worst.id, {
                            partial: evaluationStats.worst.partial,
                          })
                        : undefined
                    }
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="attendance" className="space-y-5">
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
          <Alert tone="info" compact>
            El derecho a examen se evalúa por separado del riesgo académico. La asistencia
            mínima es {ATTENDANCE_MIN_PCT}% en cada parcial; las ausencias justificadas no
            cuentan como presentes.
          </Alert>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function RiskPill({
  label,
  risk,
  detail,
}: {
  label: string;
  risk: AcademicRisk;
  detail: string;
}) {
  return (
    <div className={`rounded-lg border px-2.5 py-2 ${academicRiskClass(risk)}`}>
      <div className="text-[9px] font-bold uppercase tracking-wider opacity-70">
        {label}
      </div>
      <div className="mt-0.5 flex items-baseline justify-between gap-1">
        <span className="text-xs font-bold">{academicRiskLabel(risk)}</span>
        <span className="text-[10px] opacity-70">{detail}</span>
      </div>
    </div>
  );
}

function AttendanceRightRow({
  label,
  pct,
  right,
}: {
  label: string;
  pct: number | null | undefined;
  right: AttendanceRight;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-2.5 py-2">
      <span className="text-xs font-semibold text-slate-600">{label}</span>
      <div className="flex items-center gap-2">
        <span className={`font-mono text-xs font-bold ${attendanceRightText(right)}`}>
          {fmtPercent(pct, 1)}
        </span>
        <Badge variant="outline" className={attendanceRightClass(right)}>
          {attendanceRightShortLabel(right)}
        </Badge>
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
  const items: {
    id: string;
    name: string;
    pct: number;
    partial: 1 | 2;
  }[] = [];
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
        id: evaluation.id,
        name: `P${ordinal} · ${evaluation.name}`,
        pct: (score / denominator) * 100,
        partial: ordinal,
      });
    });
  }

  const best = items.reduce<(typeof items)[number] | null>(
    (current, item) => (!current || item.pct > current.pct ? item : current),
    null,
  );
  const worst = items.reduce<(typeof items)[number] | null>(
    (current, item) => (!current || item.pct < current.pct ? item : current),
    null,
  );

  return { best, worst, missing };
}

function buildGoal(student: CourseAnalysis['students'][number]) {
  if (student.final_grade !== null) {
    const approved = student.final_grade >= 70;
    return {
      value: fmtScore(student.final_grade),
      label: approved ? 'Aprobado' : 'Reprobado',
      badge: approved ? ('success' as const) : ('destructive' as const),
      hint: approved
        ? 'La nota final alcanzó el mínimo de 70. La asistencia se revisa aparte.'
        : 'La nota final no alcanzó el mínimo de 70. La asistencia se revisa aparte.',
      margin: null,
      border: approved ? 'border-l-emerald-500' : 'border-l-rose-500',
    };
  }

  if (student.np1 !== null) {
    if (!student.mathematically_possible) {
      return {
        value: '—',
        label: 'No alcanza',
        badge: 'destructive' as const,
        hint: `Con la fórmula oficial, necesitaría ${fmtNumber(student.points_needed_in_p2 ?? 0, 0)} puntos en el P2 y el máximo es 100. Esto no cambia el riesgo del parcial.`,
        margin: 0,
        border: 'border-l-rose-500',
      };
    }

    const needed = student.points_needed_in_p2 ?? 0;
    return {
      value: needsLabel(needed),
      label: 'Para el P2',
      badge: 'warning' as const,
      hint: `Con ${fmtScore(student.np1)} en el P1, necesita ${fmtNumber(needed, 0)} puntos en el P2 para llegar a 70. La nota final es el promedio de ambos parciales.`,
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
  classId,
  ordinal,
  title,
  partial,
  student,
}: {
  classId: string;
  ordinal: 1 | 2;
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

  const progressLabel =
    student.status === 'InProgress'
      ? 'En curso'
      : `${fmtNumber(student.progress_pct, 0)}%`;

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
          <Badge variant="secondary">{progressLabel}</Badge>
        </div>
        <div className="divide-y divide-slate-100">
          {partial.evaluations.map((evaluation, index) => {
            const grade = student.grades[index];
            const max = evaluation.max_score;
            const applied = evaluation.applied;
            return (
              <Link
                key={evaluation.id}
                to={evaluationPath(classId, evaluation.id, { partial: ordinal })}
                className="flex items-center justify-between gap-2 px-[var(--card-pad)] py-2 transition-colors hover:bg-indigo-50/50 focus:outline-none focus-visible:bg-indigo-50/70"
              >
                <div className="min-w-0">
                  <div className={`truncate text-sm ${applied ? 'text-slate-700' : 'text-slate-400'}`}>
                    {evaluation.name}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Prom. {fmtNumber(evaluation.average, 1)}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <div className="text-right">
                    <div className={`text-sm font-bold ${applied ? 'text-slate-800' : 'text-slate-400'}`}>
                      {gradeValueText(grade)}
                    </div>
                    {max !== null && applied && (
                      <div className="text-[10px] text-slate-400">/ {fmtScore(max)}</div>
                    )}
                    {!applied && <div className="text-[10px] text-amber-600">Pendiente</div>}
                  </div>
                  <ChevronRight size={14} className="text-slate-300" />
                </div>
              </Link>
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

  const right = attendanceRightFromPct(student.pct);
  const allowed = allowedAbsences(
    student.present,
    student.absent,
    student.justified,
    student.other,
  );

  return (
    <Card>
      <CardContent className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-[var(--card-pad)] py-3">
          <div>
            <div className="text-sm font-bold text-slate-900">{title}</div>
            <div className="text-[11px] text-slate-400">
              {student.total_sessions} sesiones · mínimo {ATTENDANCE_MIN_PCT}%
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`font-mono text-sm font-black ${attendanceRightText(right)}`}>
              {fmtPercent(student.pct, 1)}
            </span>
            <Badge variant="outline" className={attendanceRightClass(right)}>
              {attendanceRightLabel(right)}
            </Badge>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 px-[var(--card-pad)] pt-3">
          <MiniCount label="Presente" value={student.present} tone="emerald" />
          <MiniCount label="Ausente" value={student.absent} tone="rose" />
          <MiniCount label="Justificado" value={student.justified} tone="amber" />
        </div>
        <div className={`mx-[var(--card-pad)] mt-3 rounded-lg px-3 py-2 text-xs ${
          allowed.remaining >= 0
            ? 'bg-emerald-50 text-emerald-800'
            : 'bg-rose-50 text-rose-800'
        }`}>
          {allowed.remaining >= 0
            ? `Puede faltar a ${allowed.remaining} sesión${allowed.remaining === 1 ? '' : 'es'} más y conservar el ${ATTENDANCE_MIN_PCT}%.`
            : `Superó el límite por ${Math.abs(allowed.remaining)} sesión${Math.abs(allowed.remaining) === 1 ? '' : 'es'}: no conserva el derecho al ${ATTENDANCE_MIN_PCT}%.`}
        </div>
        <div className="mt-3 grid max-h-64 grid-cols-1 gap-0 overflow-auto border-t border-slate-100">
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

function riskTone(
  risk: AcademicRisk,
): 'emerald' | 'rose' | 'amber' | undefined {
  if (risk === 'on_track') return 'emerald';
  if (risk === 'attention') return 'amber';
  if (risk === 'at_risk' || risk === 'high_risk') return 'rose';
  return undefined;
}

function InsightRow({
  label,
  value,
  tone,
  to,
}: {
  label: string;
  value: string;
  tone?: 'emerald' | 'rose' | 'amber';
  to?: string;
}) {
  const valueClass = `text-right text-xs font-semibold ${
    tone === 'emerald'
      ? 'text-emerald-700'
      : tone === 'rose'
        ? 'text-rose-700'
        : tone === 'amber'
          ? 'text-amber-700'
          : 'text-slate-800'
  }`;

  if (to) {
    return (
      <Link
        to={to}
        className="group -mx-1 flex items-start justify-between gap-3 rounded-md px-1 py-0.5 transition-colors hover:bg-indigo-50/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <span className="text-xs text-slate-500">{label}</span>
        <span className={`inline-flex items-center gap-1 ${valueClass}`}>
          {value}
          <ArrowUpRight
            size={11}
            aria-hidden
            className="text-slate-300 transition-colors group-hover:text-indigo-500"
          />
        </span>
      </Link>
    );
  }

  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-xs text-slate-500">{label}</span>
      <span className={valueClass}>{value}</span>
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
