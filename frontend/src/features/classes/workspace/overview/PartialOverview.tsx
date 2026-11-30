import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ShieldAlert, TrendingUp, Users } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { StatCard } from '@/shared/components/StatCard';
import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';
import {
  evaluationPath,
  evaluationsPath,
  importsPath,
  studentPath,
  studentsPath,
} from '@/features/classes/lib/paths';
import {
  ATTENDANCE_MIN_PCT,
  academicRiskForPhase,
  attendanceRightFromPct,
  isAcademicRisk,
  isAttendanceRisk,
  type AcademicRisk,
} from '@/features/classes/lib/risk';
import type { AttendanceAnalysis } from '@/features/classes/contracts/attendance';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialAnalysis } from '@/features/classes/contracts/gradebook';

import { AttentionList } from './AttentionList';
import {
  EvaluationTooltip,
  Histogram,
  StatusChart,
} from './OverviewCharts';
import {
  RISK_COLORS,
  RISK_ORDER,
  bucketize,
  countAcademicRisks,
  partialNumber,
  shortName,
  type AttentionItem,
} from './overviewData';

export function PartialOverview({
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
