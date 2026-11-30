import { useMemo } from 'react';
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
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
import { StudentProgressChart } from '@/features/classes/workspace/students/StudentProgressChart';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { useToast } from '@/shared/context/ToastContext';
import { exportStudentPdf } from './export';
import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';
import { classTitle } from '@/features/classes/lib/format';
import {
  ATTENDANCE_MIN_PCT,
  academicRiskBorder,
  academicRiskClass,
  academicRiskFromFinal,
  academicRiskFromPercent,
  academicRiskLabel,
  academicRiskText,
  attendanceRightFromPct,
} from '@/features/classes/lib/risk';
import { formatDelta, percentileOf } from '@/shared/lib/metrics';
import { evaluationPath, studentsPath } from '@/features/classes/lib/paths';
import {
  AttendanceRightRow,
  RiskPill,
  StudentAttendanceCard,
  StudentGradesCard,
} from './StudentCards';
import { InsightRow, riskTone } from './StudentInsightRow';
import {
  buildGoal,
  buildProgress,
  collectEvaluationStats,
} from './studentInsights';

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
