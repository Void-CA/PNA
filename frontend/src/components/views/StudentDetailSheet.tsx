import { useMemo } from 'react';
import {
  AlertTriangle,
  Award,
  CalendarCheck,
  TrendingUp,
} from 'lucide-react';

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '../ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Badge } from '../ui/badge';
import { ScrollArea } from '../ui/scroll-area';
import { Card, CardContent } from '../ui/card';
import { Progress } from '../ui/progress';
import StudentEvolutionChart from '../charts/StudentEvolutionChart';
import {
  attendanceSymbol,
  fmtNumber,
  fmtPercent,
  fmtScore,
  gradeValueScore,
  gradeValueText,
  needsLabel,
  statusLabel,
  statusVariant,
} from '../../lib/format';
import type {
  AttendanceAnalysis,
  AttendanceStudentSummary,
  CourseAnalysis,
  PartialAnalysis,
  StudentPartialSummary,
} from '../../types/domain';

interface StudentDetailSheetProps {
  course: CourseAnalysis | null;
  carnet: string | null;
  open: boolean;
  onClose: () => void;
}

export function StudentDetailSheet({
  course,
  carnet,
  open,
  onClose,
}: StudentDetailSheetProps) {
  const student = useMemo(
    () => course?.students.find((item) => item.carnet === carnet) ?? null,
    [course, carnet],
  );

  const partial1 = useMemo(
    () =>
      course?.partial1?.students.find((item) => item.carnet === carnet) ?? null,
    [course, carnet],
  );
  const partial2 = useMemo(
    () =>
      course?.partial2?.students.find((item) => item.carnet === carnet) ?? null,
    [course, carnet],
  );
  const attendance1 = useMemo(
    () =>
      course?.attendance1?.students.find((item) => item.carnet === carnet) ?? null,
    [course, carnet],
  );
  const attendance2 = useMemo(
    () =>
      course?.attendance2?.students.find((item) => item.carnet === carnet) ?? null,
    [course, carnet],
  );

  if (!open || !student) {
    return null;
  }

  const p1Chart = buildChart(course?.partial1 ?? null, partial1);
  const p2Chart = buildChart(course?.partial2 ?? null, partial2);
  const attendancePct = student.attendance_pct;

  return (
    <Sheet open={open} onOpenChange={(value) => !value && onClose()}>
      <SheetContent className="w-full sm:max-w-2xl p-0 flex flex-col gap-0 bg-slate-50">
        <div className="bg-white p-6 border-b border-slate-200">
          <SheetHeader className="text-left space-y-4">
            <div className="flex justify-between items-start gap-4">
              <div>
                <SheetTitle className="text-2xl font-bold text-slate-900">
                  {student.name}
                </SheetTitle>
                <SheetDescription className="font-mono text-slate-500 mt-1">
                  {student.carnet}
                  {student.program ? ` · ${student.program}` : ''}
                </SheetDescription>
              </div>
              <Badge
                variant={statusVariant(student.status)}
                className="px-3 py-1 text-xs uppercase tracking-wide"
              >
                {statusLabel(student.status)}
              </Badge>
            </div>
          </SheetHeader>

          <div className="grid grid-cols-4 gap-3 mt-5">
            <HeaderMetric label="P1" value={fmtScore(partial1?.np ?? student.np1)} />
            <HeaderMetric label="P2" value={fmtScore(partial2?.np ?? student.np2)} />
            <HeaderMetric
              label="Final"
              value={fmtScore(student.final_grade)}
              accent={student.final_grade !== null && student.final_grade >= 70}
            />
            <HeaderMetric label="Asistencia" value={fmtPercent(attendancePct, 1)} />
          </div>
        </div>

        <ScrollArea className="flex-1">
          <div className="p-6 space-y-6">
            {student.final_grade === null && student.points_needed_in_p2 !== null && (
              <div
                className={`rounded-xl border p-4 text-sm flex gap-3 ${
                  student.mathematically_possible
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                <AlertTriangle className="shrink-0" size={18} />
                <div>
                  {student.mathematically_possible ? (
                    <>
                      Para aprobar necesita{' '}
                      <strong>{needsLabel(student.points_needed_in_p2)}</strong> en el
                      segundo parcial.
                    </>
                  ) : (
                    <>
                      Ya no puede alcanzar 70: necesitaría{' '}
                      <strong>{fmtNumber(student.points_needed_in_p2, 0)}</strong> puntos
                      en el P2 y el máximo es 100.
                    </>
                  )}
                </div>
              </div>
            )}

            <Tabs defaultValue="evolution" className="w-full">
              <TabsList className="grid w-full grid-cols-3 bg-slate-200/60">
                <TabsTrigger value="evolution">Evolución</TabsTrigger>
                <TabsTrigger value="grades">Notas</TabsTrigger>
                <TabsTrigger value="attendance">Asistencia</TabsTrigger>
              </TabsList>

              <TabsContent value="evolution" className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Metric
                    icon={TrendingUp}
                    label="Nota P1"
                    value={fmtScore(partial1?.np ?? student.np1)}
                    hint={partial1 ? `${fmtScore(partial1.declared_total)} pts` : '—'}
                  />
                  <Metric
                    icon={Award}
                    label="Nota P2"
                    value={fmtScore(partial2?.np ?? student.np2)}
                    hint={partial2 ? `${fmtScore(partial2.declared_total)} pts` : '—'}
                  />
                </div>

                {p1Chart.length > 0 && (
                  <ChartCard title="Evolución del Parcial 1" data={p1Chart} />
                )}
                {p2Chart.length > 0 && (
                  <ChartCard title="Evolución del Parcial 2" data={p2Chart} />
                )}
                {p1Chart.length === 0 && p2Chart.length === 0 && (
                  <div className="text-sm text-slate-500 text-center py-8">
                    Sin evaluaciones para graficar.
                  </div>
                )}

                {partial1 && (
                  <ProgressCard
                    title="Avance del Parcial 1"
                    pct={partial1.progress_pct}
                    hint={`${fmtScore(partial1.np)} de ${fmtScore(partial1.declared_total)} puntos`}
                  />
                )}
                {partial2 && (
                  <ProgressCard
                    title="Avance del Parcial 2"
                    pct={partial2.progress_pct}
                    hint={`${fmtScore(partial2.np)} de ${fmtScore(partial2.declared_total)} puntos`}
                  />
                )}
              </TabsContent>

              <TabsContent value="grades" className="mt-4 space-y-4">
                {course?.partial1 && (
                  <GradesCard
                    title="Parcial 1"
                    partial={course.partial1}
                    student={partial1}
                  />
                )}
                {course?.partial2 && (
                  <GradesCard
                    title="Parcial 2"
                    partial={course.partial2}
                    student={partial2}
                  />
                )}
                {!course?.partial1 && !course?.partial2 && (
                  <div className="text-sm text-slate-500 text-center py-8">
                    Sin notas registradas.
                  </div>
                )}
              </TabsContent>

              <TabsContent value="attendance" className="mt-4 space-y-4">
                <AttendanceCard
                  title="Parcial 1"
                  analysis={course?.attendance1 ?? null}
                  student={attendance1}
                />
                <AttendanceCard
                  title="Parcial 2"
                  analysis={course?.attendance2 ?? null}
                  student={attendance2}
                />
                {!course?.attendance1 && !course?.attendance2 && (
                  <div className="text-sm text-slate-500 text-center py-8">
                    Sin asistencia registrada.
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

function buildChart(
  partial: PartialAnalysis | null,
  student: StudentPartialSummary | null,
) {
  if (!partial || !student) return [];
  return partial.evaluations
    .map((evaluation, index) => ({ evaluation, index }))
    .filter(({ evaluation }) => evaluation.applied)
    .map(({ evaluation, index }) => ({
    exam: evaluation.name,
    score: gradeValueScore(student.grades[index]) ?? 0,
    classAverage: evaluation.average ?? 0,
  }));
}

function HeaderMetric({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-center">
      <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </div>
      <div className={`text-lg font-black ${accent ? 'text-emerald-700' : 'text-slate-900'}`}>
        {value}
      </div>
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof TrendingUp;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className="h-9 w-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
          <Icon size={16} />
        </div>
        <div>
          <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
            {label}
          </div>
          <div className="text-xl font-black text-slate-900">{value}</div>
          <div className="text-[10px] text-slate-400">{hint}</div>
        </div>
      </CardContent>
    </Card>
  );
}

function ChartCard({ title, data }: { title: string; data: any[] }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="mb-3">
          <h4 className="font-bold text-sm text-slate-900">{title}</h4>
          <p className="text-xs text-slate-500">Estudiante vs. promedio de la clase</p>
        </div>
        <div className="-ml-3">
          <StudentEvolutionChart data={data} />
        </div>
      </CardContent>
    </Card>
  );
}

function ProgressCard({
  title,
  pct,
  hint,
}: {
  title: string;
  pct: number | null;
  hint: string;
}) {
  return (
    <Card>
      <CardContent className="p-4 space-y-2">
        <div className="flex items-center justify-between">
          <div className="text-sm font-bold text-slate-800">{title}</div>
          <div className="text-xs text-slate-500">{fmtPercent(pct, 1)}</div>
        </div>
        <Progress value={Math.min(100, Math.max(0, pct ?? 0))} />
        <div className="text-[10px] text-slate-400">{hint}</div>
      </CardContent>
    </Card>
  );
}

function GradesCard({
  title,
  partial,
  student,
}: {
  title: string;
  partial: PartialAnalysis;
  student: StudentPartialSummary | null;
}) {
  return (
    <Card>
      <CardContent className="p-0">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <div className="font-bold text-sm text-slate-900">{title}</div>
          <Badge variant="secondary">
            NP {fmtScore(student?.np ?? 0)} / {fmtScore(partial.class.declared_total)}
          </Badge>
        </div>
        <div className="divide-y divide-slate-100">
          {partial.evaluations.map((evaluation, index) => {
            const grade = student?.grades[index];
            const score = gradeValueScore(grade);
            const max = evaluation.max_score;
            const good =
              score !== null && max !== null && max > 0
                ? (score / max) * 100 >= 60
                : score !== null;
            return (
              <div
                key={evaluation.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-700 truncate">
                    {evaluation.name}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Promedio clase: {fmtNumber(evaluation.average, 1)}
                  </div>
                </div>
                <Badge variant={good ? 'success' : 'destructive'}>
                  {gradeValueText(grade)}
                  {max !== null ? ` / ${fmtScore(max)}` : ''}
                </Badge>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function AttendanceCard({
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
        <CardContent className="p-4 text-sm text-slate-500">
          {title}: sin datos de asistencia.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-0">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <CalendarCheck size={15} /> {title}
          </div>
          <div className="text-xs text-slate-500">
            {fmtPercent(student.pct, 1)} calculado · {fmtPercent(student.official_pct, 1)}{' '}
            oficial
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 p-3">
          <MiniCount label="Presente" value={student.present} tone="emerald" />
          <MiniCount label="Ausente" value={student.absent} tone="rose" />
          <MiniCount label="Justificado" value={student.justified} tone="amber" />
        </div>
        <div className="max-h-52 overflow-auto divide-y divide-slate-100">
          {analysis.sessions.map((session, index) => {
            const state = student.states[index];
            return (
              <div
                key={`${session.position}-${session.label}`}
                className="flex items-center justify-between px-4 py-1.5 text-xs"
              >
                <span className="text-slate-600">
                  {session.label}
                  {session.date ? ` · ${session.date}` : ''}
                </span>
                <span className="font-bold text-slate-700">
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
    emerald: 'text-emerald-700 bg-emerald-50',
    rose: 'text-rose-700 bg-rose-50',
    amber: 'text-amber-700 bg-amber-50',
  };

  return (
    <div className={`rounded-lg px-2 py-1.5 text-center ${tones[tone]}`}>
      <div className="text-[9px] font-bold uppercase tracking-wider opacity-70">{label}</div>
      <div className="text-base font-black">{value}</div>
    </div>
  );
}
