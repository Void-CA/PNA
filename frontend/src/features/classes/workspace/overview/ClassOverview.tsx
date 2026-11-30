import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ChevronRight,
  ClipboardList,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { StatCard } from '@/shared/components/StatCard';
import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';
import {
  classOverviewPath,
  evaluationPath,
  evaluationsPath,
  importsPath,
  studentPath,
  studentsPath,
} from '@/features/classes/lib/paths';
import {
  ATTENDANCE_MIN_PCT,
  academicRiskClass,
  academicRiskForPhase,
  academicRiskFromFinal,
  academicRiskLabel,
  attendanceRightClass,
  attendanceRightFromPct,
  attendanceRightShortLabel,
  isAcademicRisk,
  isAttendanceRisk,
  worstAttendanceRight,
  type AcademicRisk,
  type AttendanceRight,
} from '@/features/classes/lib/risk';
import type { AttendanceAnalysis } from '@/features/classes/domain/attendance';
import type { CourseAnalysis } from '@/features/classes/domain/course';
import type { PartialAnalysis, StudentPartialSummary } from '@/features/classes/domain/gradebook';

interface ClassOverviewProps {
  classId: string;
  course: CourseAnalysis;
  partial: 1 | 2 | 'final';
}

const RISK_COLORS: Record<AcademicRisk, string> = {
  on_track: '#10b981',
  attention: '#f59e0b',
  at_risk: '#f97316',
  high_risk: '#f43f5e',
  no_data: '#94a3b8',
};

const OUTCOME_COLORS: Record<'approved' | 'failed' | 'in_progress', string> = {
  approved: '#10b981',
  failed: '#f43f5e',
  in_progress: '#94a3b8',
};

interface AttentionItem {
  carnet: string;
  name: string;
  academicRisk: AcademicRisk;
  academicDetail: string;
  attendanceRight: AttendanceRight;
  attendanceDetail: string;
}

const RISK_ORDER: Record<AcademicRisk, number> = {
  high_risk: 0,
  at_risk: 1,
  attention: 2,
  no_data: 3,
  on_track: 4,
};

export function ClassOverview({ classId, course, partial }: ClassOverviewProps) {
  const analysis = partial === 1 ? course.partial1 : partial === 2 ? course.partial2 : null;
  const attendance = partial === 1 ? course.attendance1 : partial === 2 ? course.attendance2 : null;

  if (partial === 'final') {
    return <FinalOverview classId={classId} course={course} />;
  }

  if (!analysis) {
    return (
      <EmptyPanel
        title={`Parcial ${partial} sin datos`}
        text="Importa las notas de este parcial para ver el resumen."
      />
    );
  }

  return (
    <PartialOverview
      classId={classId}
      course={course}
      analysis={analysis}
      attendance={attendance}
      ordinal={partial}
    />
  );
}

function PartialOverview({
  classId,
  course,
  analysis,
  attendance,
  ordinal,
}: {
  classId: string;
  course: CourseAnalysis;
  analysis: PartialAnalysis;
  attendance: AttendanceAnalysis | null;
  ordinal: 1 | 2;
}) {
  const navigate = useNavigate();
  const applied = analysis.evaluations.filter((evaluation) => evaluation.applied).length;
  const distribution = useMemo(
    () =>
      bucketize(
        analysis.students.map((student) => student.np),
        analysis.class.declared_total,
      ),
    [analysis],
  );

  const finalByCarnet = useMemo(
    () =>
      new Map(
        course.students.map((student) => [student.carnet, student.final_grade]),
      ),
    [course.students],
  );

  const risks = useMemo(
    () => countAcademicRisks(analysis.students, finalByCarnet, ordinal),
    [analysis.students, finalByCarnet, ordinal],
  );
  const attendanceByCarnet = useMemo(
    () =>
      new Map(
        (attendance?.students ?? []).map((student) => [student.carnet, student]),
      ),
    [attendance],
  );

  const riskData = useMemo(
    () => [
      {
        name: 'Al día',
        value: risks.on_track,
        color: RISK_COLORS.on_track,
        risk: 'on_track' as AcademicRisk,
      },
      {
        name: 'Atención',
        value: risks.attention,
        color: RISK_COLORS.attention,
        risk: 'attention' as AcademicRisk,
      },
      {
        name: 'En riesgo',
        value: risks.at_risk,
        color: RISK_COLORS.at_risk,
        risk: 'at_risk' as AcademicRisk,
      },
      {
        name: 'Riesgo alto',
        value: risks.high_risk,
        color: RISK_COLORS.high_risk,
        risk: 'high_risk' as AcademicRisk,
      },
      {
        name: 'En curso',
        value: risks.no_data,
        color: RISK_COLORS.no_data,
        risk: 'no_data' as AcademicRisk,
      },
    ],
    [risks],
  );

  const evaluationData = useMemo(
    () =>
      analysis.evaluations
        .filter((evaluation) => evaluation.applied)
        .map((evaluation) => {
          const maximo = evaluation.max_score ?? 0;
          const promedio = evaluation.average ?? 0;
          return {
            id: evaluation.id,
            name: shortName(evaluation.name),
            promedio,
            faltante: Math.max(0, maximo - promedio),
            maximo,
          };
        }),
    [analysis],
  );

  const openEvaluation = (entry: unknown) => {
    const id = (entry as { payload?: { id?: string } } | undefined)?.payload?.id;
    if (id) navigate(evaluationPath(classId, id, { partial: ordinal }));
  };

  const academicRiskCount =
    risks.attention + risks.at_risk + risks.high_risk;
  const attendanceRiskCount = (attendance?.students ?? []).filter(
    (student) => student.pct !== null && student.pct < ATTENDANCE_MIN_PCT,
  ).length;

  const attention = useMemo<AttentionItem[]>(() => {
    return analysis.students
      .map((student) => {
        const record = attendanceByCarnet.get(student.carnet) ?? null;
        const finalGrade = finalByCarnet.get(student.carnet) ?? null;
        const partialPercent =
          student.status === 'InProgress' ? null : student.progress_pct;
        const risk = academicRiskForPhase(ordinal, partialPercent, finalGrade);
        const right = attendanceRightFromPct(record?.pct);
        return {
          carnet: student.carnet,
          name: student.name,
          academicRisk: risk,
          academicDetail:
            ordinal === 1
              ? `${fmtScore(student.np)}/${fmtScore(
                  analysis.class.declared_total,
                )} · ${fmtPercent(student.progress_pct, 0)}`
              : finalGrade !== null
                ? `${fmtScore(finalGrade)}/70 · P2 ${fmtPercent(
                    student.progress_pct,
                    0,
                  )}`
                : `P2 ${fmtPercent(student.progress_pct, 0)} · sin nota final`,
          attendanceRight: right,
          attendanceDetail:
            record?.pct !== null && record?.pct !== undefined
              ? fmtPercent(record.pct, 1)
              : 'Sin datos',
          sortValue: record?.pct ?? 101,
        };
      })
      .filter(
        (student) =>
          isAcademicRisk(student.academicRisk) ||
          isAttendanceRisk(student.attendanceRight),
      )
      .sort(
        (a, b) =>
          RISK_ORDER[a.academicRisk] - RISK_ORDER[b.academicRisk] ||
          a.sortValue - b.sortValue,
      )
      .slice(0, 10)
      .map(({ sortValue: _sortValue, ...item }) => item);
  }, [analysis, attendanceByCarnet, finalByCarnet, ordinal]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          icon={Users}
          label="Estudiantes"
          value={String(analysis.class.student_count)}
          hint={`${applied} de ${analysis.class.evaluation_count} evaluaciones`}
          tone="indigo"
          to={studentsPath(classId, { partial: ordinal })}
        />
        <StatCard
          icon={TrendingUp}
          label="Promedio NP"
          value={fmtNumber(analysis.class.overall_average, 1)}
          hint={`sobre ${fmtScore(analysis.class.declared_total)} pts`}
          tone="blue"
          to={evaluationsPath(classId, { partial: ordinal })}
        />
        <StatCard
          icon={AlertTriangle}
          label="Riesgo académico"
          value={String(academicRiskCount)}
          hint={`${risks.attention} atención · ${risks.at_risk + risks.high_risk} en riesgo`}
          tone={academicRiskCount > 0 ? 'amber' : 'emerald'}
          to={studentsPath(classId, { partial: ordinal, risk: 'risk' })}
        />
        <StatCard
          icon={ShieldAlert}
          label="Sin derecho a examen"
          value={attendance ? String(attendanceRiskCount) : '—'}
          hint={
            attendance
              ? `${attendance.class.student_count} con asistencia · mínimo ${ATTENDANCE_MIN_PCT}%`
              : 'sin datos de asistencia'
          }
          tone={attendanceRiskCount > 0 ? 'rose' : 'teal'}
          to={
            attendance
              ? studentsPath(classId, {
                  partial: ordinal,
                  attendance: 'lost',
                })
              : undefined
          }
        />
      </div>

      <div className="grid lg:grid-cols-7 gap-5">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Distribución del parcial</CardTitle>
            <p className="text-xs text-slate-500">
              Porcentaje de avance de cada estudiante sobre los puntos evaluados.
              Haz clic en un rango para ver esos estudiantes.
            </p>
          </CardHeader>
          <CardContent>
            <Histogram
              data={distribution}
              color="#4f46e5"
              onSelect={(range) =>
                navigate(studentsPath(classId, { partial: ordinal, range }))
              }
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>
              {ordinal === 1
                ? 'Riesgo académico del parcial'
                : 'Riesgo académico desde el P2'}
            </CardTitle>
            <p className="text-xs text-slate-500">
              {ordinal === 1
                ? 'Bandas 70 / 60 / 50 sobre el porcentaje evaluado. No es el resultado final del curso.'
                : 'Bandas 70 / 60 / 50 sobre la nota final (NP1 + NP2) / 2.'}{' '}
              Haz clic en una banda para filtrar estudiantes.
            </p>
          </CardHeader>
          <CardContent>
            <StatusChart
              data={riskData}
              onSelect={(datum) => {
                if (datum.risk) {
                  navigate(
                    studentsPath(classId, {
                      partial: ordinal,
                      risk: datum.risk,
                    }),
                  );
                }
              }}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Promedio y faltante por evaluación</CardTitle>
          <p className="text-xs text-slate-500">
            La barra completa equivale al máximo de la evaluación; la parte clara es
            lo que falta para alcanzarlo. Haz clic en una evaluación para abrir su
            detalle.
          </p>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={evaluationData} margin={{ top: 8, right: 16, left: 0, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-20} dy={8} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip content={<EvaluationTooltip />} />
                <Legend />
                <Bar
                  dataKey="promedio"
                  name="Promedio"
                  stackId="evaluacion"
                  fill="#6366f1"
                  cursor="pointer"
                  onClick={openEvaluation}
                />
                <Bar
                  dataKey="faltante"
                  name="Faltante"
                  stackId="evaluacion"
                  fill="#c4b5fd"
                  radius={[4, 4, 0, 0]}
                  cursor="pointer"
                  onClick={openEvaluation}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <AttentionList
        title="Atención académica y de asistencia"
        items={attention}
        emptyText="Sin estudiantes en riesgo académico o de asistencia."
        onOpen={(carnet) =>
          navigate(studentPath(classId, carnet, { partial: ordinal }))
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>
          Parcial {partialNumber(course, analysis)} · máximo evaluado{' '}
          {fmtScore(analysis.class.declared_total)} puntos · promedio de clase{' '}
          {fmtNumber(analysis.class.overall_average, 1)}
        </span>
        <Link
          to={importsPath(classId, { partial: ordinal })}
          className="font-semibold text-indigo-600 hover:text-indigo-700"
        >
          Ver datos de origen
        </Link>
      </div>
    </div>
  );
}

function FinalOverview({ classId, course }: { classId: string; course: CourseAnalysis }) {
  const navigate = useNavigate();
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

  const outcomeData = useMemo(
    () => [
      {
        name: 'Aprobados',
        value: course.class.approved_count,
        color: OUTCOME_COLORS.approved,
        range: 'pass',
      },
      {
        name: 'Reprobados',
        value: course.class.failed_count,
        color: OUTCOME_COLORS.failed,
        range: 'fail',
      },
      {
        name: 'En curso',
        value: course.class.in_progress_count,
        color: OUTCOME_COLORS.in_progress,
        range: 'none',
      },
    ],
    [course],
  );

  const comparison = [
    {
      name: 'Parcial 1',
      promedio: course.partial1?.class.overall_average ?? 0,
      partial: 1 as const,
    },
    {
      name: 'Parcial 2',
      promedio: course.partial2?.class.overall_average ?? 0,
      partial: 2 as const,
    },
    {
      name: 'Final',
      promedio: course.class.average_final ?? 0,
      partial: 'final' as const,
    },
  ];

  const attendanceByCarnet = useMemo(
    () => ({
      p1: new Map(
        (course.attendance1?.students ?? []).map((student) => [
          student.carnet,
          student.pct,
        ]),
      ),
      p2: new Map(
        (course.attendance2?.students ?? []).map((student) => [
          student.carnet,
          student.pct,
        ]),
      ),
    }),
    [course.attendance1, course.attendance2],
  );

  const academicRiskCount = course.students.filter(
    (student) =>
      isAcademicRisk(academicRiskFromFinal(student.final_grade)),
  ).length;

  const attendanceRiskCount = course.students.filter((student) => {
    const right = attendanceRightForFinal(student.carnet, attendanceByCarnet);
    return right === 'lost';
  }).length;
  const hasAttendance = !!(course.attendance1 || course.attendance2);

  const attention = useMemo<AttentionItem[]>(() => {
    return course.students
      .map((student) => {
        const risk = academicRiskFromFinal(student.final_grade);
        const right = attendanceRightForFinal(student.carnet, attendanceByCarnet);
        const first = attendanceByCarnet.p1.get(student.carnet) ?? null;
        const second = attendanceByCarnet.p2.get(student.carnet) ?? null;
        const attendanceDetail =
          [
            first !== null ? `P1 ${fmtPercent(first, 0)}` : null,
            second !== null ? `P2 ${fmtPercent(second, 0)}` : null,
          ]
            .filter(Boolean)
            .join(' · ') || 'Sin datos';
        return {
          carnet: student.carnet,
          name: student.name,
          academicRisk: risk,
          academicDetail:
            student.final_grade !== null
              ? `Final ${fmtScore(student.final_grade)} / 70`
              : 'Sin nota final',
          attendanceRight: right,
          attendanceDetail,
          sortValue: student.final_grade ?? 101,
        };
      })
      .filter(
        (student) =>
          isAcademicRisk(student.academicRisk) ||
          isAttendanceRisk(student.attendanceRight),
      )
      .sort(
        (a, b) =>
          RISK_ORDER[a.academicRisk] - RISK_ORDER[b.academicRisk] ||
          a.sortValue - b.sortValue,
      )
      .slice(0, 10)
      .map(({ sortValue: _sortValue, ...item }) => item);
  }, [course.students, attendanceByCarnet]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          icon={Users}
          label="Estudiantes"
          value={String(course.class.student_count)}
          hint={`${course.class.partial1_students} en P1 · ${course.class.partial2_students} en P2`}
          tone="indigo"
          to={studentsPath(classId, { partial: 'final' })}
        />
        <StatCard
          icon={TrendingUp}
          label="Promedio final"
          value={fmtNumber(course.class.average_final, 1)}
          hint="NP1 + NP2 / 2"
          tone="blue"
          to={studentsPath(classId, {
            partial: 'final',
            sort: 'final',
            dir: 'desc',
          })}
        />
        <StatCard
          icon={AlertTriangle}
          label="Riesgo académico"
          value={String(academicRiskCount)}
          hint={`${course.class.approved_count} aprobados · ${course.class.in_progress_count} en curso`}
          tone={academicRiskCount > 0 ? 'amber' : 'emerald'}
          to={studentsPath(classId, { partial: 'final', risk: 'risk' })}
        />
        <StatCard
          icon={ShieldAlert}
          label="Sin derecho a examen"
          value={hasAttendance ? String(attendanceRiskCount) : '—'}
          hint={
            hasAttendance
              ? `mínimo ${ATTENDANCE_MIN_PCT}% por parcial`
              : 'sin datos de asistencia'
          }
          tone={attendanceRiskCount > 0 ? 'rose' : 'teal'}
          to={
            hasAttendance
              ? studentsPath(classId, {
                  partial: 'final',
                  attendance: 'lost',
                })
              : undefined
          }
        />
      </div>

      <div className="grid lg:grid-cols-7 gap-5">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Distribución de la nota final</CardTitle>
            <p className="text-xs text-slate-500">
              Rangos de 0 a 100 puntos. Haz clic en un rango para ver esos estudiantes.
            </p>
          </CardHeader>
          <CardContent>
            <Histogram
              data={distribution}
              color="#0ea5e9"
              onSelect={(range) =>
                navigate(studentsPath(classId, { partial: 'final', range }))
              }
            />
          </CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Resultado del curso</CardTitle>
            <p className="text-xs text-slate-500">
              Aprobado si la nota final llega a 70. La asistencia se evalúa aparte.
              Haz clic en un resultado para filtrar estudiantes.
            </p>
          </CardHeader>
          <CardContent>
            <StatusChart
              data={outcomeData}
              onSelect={(datum) => {
                if (datum.range) {
                  navigate(
                    studentsPath(classId, {
                      partial: 'final',
                      range: datum.range,
                    }),
                  );
                }
              }}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Comparativa de parciales</CardTitle>
          <p className="text-xs text-slate-500">
            La nota final se calcula como el promedio de NP1 y NP2. Haz clic en un
            parcial para abrir su resumen.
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
                <Bar
                  dataKey="promedio"
                  fill="#4f46e5"
                  radius={[6, 6, 0, 0]}
                  cursor="pointer"
                  onClick={(entry) => {
                    const partial = (
                      entry as { payload?: { partial?: 1 | 2 | 'final' } }
                    ).payload?.partial;
                    if (partial) {
                      navigate(classOverviewPath(classId, { partial }));
                    }
                  }}
                >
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

      <AttentionList
        title="Prioridad de atención"
        items={attention}
        emptyText="Sin estudiantes en riesgo académico o de asistencia."
        onOpen={(carnet) =>
          navigate(studentPath(classId, carnet, { partial: 'final' }))
        }
      />

      <div className="flex justify-end text-xs">
        <Link
          to={importsPath(classId, { partial: 'final' })}
          className="font-semibold text-indigo-600 hover:text-indigo-700"
        >
          Ver datos de origen
        </Link>
      </div>
    </div>
  );
}

function AttentionList({
  title,
  items,
  emptyText,
  onOpen,
}: {
  title: string;
  items: AttentionItem[];
  emptyText: string;
  onOpen: (carnet: string) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {items.length === 0 ? (
          <div className="px-[var(--card-pad)] py-4 text-sm text-slate-500">
            {emptyText}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Estudiante</TableHead>
                <TableHead>Riesgo académico</TableHead>
                <TableHead>Asistencia</TableHead>
                <TableHead className="w-8" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((student) => (
                <TableRow
                  key={student.carnet}
                  role="link"
                  tabIndex={0}
                  aria-label={`Abrir ficha de ${student.name}`}
                  onClick={() => onOpen(student.carnet)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onOpen(student.carnet);
                    }
                  }}
                  className="group cursor-pointer hover:bg-indigo-50/40"
                >
                  <TableCell>
                    <div className="text-sm font-semibold text-slate-800">
                      {student.name}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {student.carnet}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className={academicRiskClass(student.academicRisk)}
                      >
                        {academicRiskLabel(student.academicRisk)}
                      </Badge>
                      <span className="text-xs text-slate-500">
                        {student.academicDetail}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className={attendanceRightClass(student.attendanceRight)}
                      >
                        {attendanceRightShortLabel(student.attendanceRight)}
                      </Badge>
                      <span className="text-xs text-slate-500">
                        {student.attendanceDetail}
                      </span>
                    </div>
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
        )}
      </CardContent>
    </Card>
  );
}

interface EvaluationChartDatum {
  id: string;
  name: string;
  promedio: number;
  faltante: number;
  maximo: number;
}

function EvaluationTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ payload: EvaluationChartDatum }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const datum = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs shadow-lg">
      <div className="font-semibold text-slate-800">{label ?? datum.name}</div>
      <div className="mt-1 text-slate-600">
        Promedio: <span className="font-semibold">{fmtNumber(datum.promedio, 1)}</span>
      </div>
      <div className="text-slate-600">
        Faltante: <span className="font-semibold">{fmtNumber(datum.faltante, 1)}</span>
      </div>
      <div className="text-slate-500">
        Máximo: <span className="font-semibold">{fmtNumber(datum.maximo, 1)}</span>
      </div>
    </div>
  );
}

function Histogram({
  data,
  color,
  onSelect,
}: {
  data: { label: string; count: number; range: string }[];
  color: string;
  onSelect?: (range: string) => void;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
          <Tooltip />
          <Bar
            dataKey="count"
            fill={color}
            radius={[4, 4, 0, 0]}
            cursor={onSelect ? 'pointer' : undefined}
            onClick={(entry) => {
              const range = (
                entry as { payload?: { range?: string } }
              ).payload?.range;
              if (range) onSelect?.(range);
            }}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function StatusChart({
  data,
  onSelect,
}: {
  data: {
    name: string;
    value: number;
    color: string;
    risk?: string;
    range?: string;
  }[];
  onSelect?: (datum: { risk?: string; range?: string }) => void;
}) {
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
          <Bar
            dataKey="value"
            radius={[0, 4, 4, 0]}
            cursor={onSelect ? 'pointer' : undefined}
            onClick={(entry) => {
              const payload = (
                entry as { payload?: { risk?: string; range?: string } }
              ).payload;
              if (payload) onSelect?.(payload);
            }}
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function bucketize(
  values: number[],
  max: number,
): { label: string; count: number; range: string }[] {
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
    range: range.label,
  }));
}

function countAcademicRisks(
  students: StudentPartialSummary[],
  finalByCarnet: Map<string, number | null>,
  ordinal: 1 | 2,
): Record<AcademicRisk, number> {
  const counts: Record<AcademicRisk, number> = {
    on_track: 0,
    attention: 0,
    at_risk: 0,
    high_risk: 0,
    no_data: 0,
  };
  students.forEach((student) => {
    const partialPercent =
      student.status === 'InProgress' ? null : student.progress_pct;
    const risk = academicRiskForPhase(
      ordinal,
      partialPercent,
      finalByCarnet.get(student.carnet) ?? null,
    );
    counts[risk] += 1;
  });
  return counts;
}

function attendanceRightForFinal(
  carnet: string,
  attendance: { p1: Map<string, number | null>; p2: Map<string, number | null> },
): AttendanceRight {
  return worstAttendanceRight([
    attendance.p1.get(carnet) ?? null,
    attendance.p2.get(carnet) ?? null,
  ]);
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
