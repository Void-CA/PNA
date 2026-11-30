import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import { AlertTriangle, ShieldAlert, TrendingUp, Users } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { StatCard } from '@/shared/components/StatCard';
import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';
import {
  classOverviewPath,
  importsPath,
  studentPath,
  studentsPath,
} from '@/features/classes/lib/paths';
import {
  ATTENDANCE_MIN_PCT,
  academicRiskFromFinal,
  isAcademicRisk,
  isAttendanceRisk,
} from '@/features/classes/lib/risk';
import type { CourseAnalysis } from '@/features/classes/contracts/course';

import { AttentionList } from './AttentionList';
import { Histogram, StatusChart } from './OverviewCharts';
import {
  OUTCOME_COLORS,
  RISK_ORDER,
  attendanceRightForFinal,
  bucketize,
  type AttentionItem,
} from './overviewData';

export function FinalOverview({
  classId,
  course,
}: {
  classId: string;
  course: CourseAnalysis;
}) {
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

  const academicRiskCount = course.students.filter((student) =>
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
