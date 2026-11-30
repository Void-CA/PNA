import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  ChevronRight,
  ScatterChart as ScatterIcon,
  TrendingUp,
} from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { fmtNumber, fmtPercent } from '@/shared/lib/format';
import { gradeValueScore } from '@/features/classes/lib/format';
import {
  evaluationPath,
  studentPath,
  studentsPath,
} from '@/features/classes/lib/paths';
import { ATTENDANCE_MIN_PCT } from '@/features/classes/lib/risk';
import { mean, pearson } from '@/shared/lib/metrics';
import type { PartialAnalysis } from '@/features/classes/contracts/gradebook';

export function AnalysisPage() {
  const { course, classId, selectedPartial } = useClassData();
  const navigate = useNavigate();
  if (!course) return null;

  const ordinal: 1 | 2 = selectedPartial === 2 ? 2 : 1;

  const openStudent = (entry: unknown) => {
    const carnet = (entry as { payload?: { carnet?: string } } | undefined)
      ?.payload?.carnet;
    if (carnet) {
      navigate(studentPath(classId, carnet, { partial: ordinal }));
    }
  };

  const openEvaluation = (entry: unknown) => {
    const id = (entry as { payload?: { id?: string } } | undefined)?.payload?.id;
    if (id) navigate(evaluationPath(classId, id, { partial: ordinal }));
  };

  if (course.class.student_count < 10) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-16 text-center">
          <AlertTriangle className="mx-auto text-amber-500" size={30} />
          <h3 className="mt-3 text-lg font-bold text-slate-800">
            Se necesitan más datos
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            El análisis exploratorio se muestra con al menos 10 estudiantes para evitar
            conclusiones poco confiables.
          </p>
        </CardContent>
      </Card>
    );
  }

  const partial =
    selectedPartial === 2 ? course.partial2 : course.partial1;
  if (!partial) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-16 text-center text-sm text-slate-500">
          No hay notas de parcial para analizar.
        </CardContent>
      </Card>
    );
  }

  const attendancePairs = course.students
    .filter(
      (student) =>
        student.final_grade !== null && student.attendance_pct !== null,
    )
    .map((student) => ({
      x: student.attendance_pct as number,
      y: student.final_grade as number,
      name: student.name,
      carnet: student.carnet,
    }));
  const attendanceCorrelation = pearson(attendancePairs);

  const evalRows = buildEvaluationRows(partial);
  const correlations = evalRows
    .map((row) => ({
      ...row,
      correlation: pearson(row.pairs),
    }))
    .filter((row) => row.correlation !== null && row.correlation.n >= 10);

  const deltas = course.students
    .filter((student) => student.np1 !== null && student.np2 !== null)
    .map((student) => (student.np2 as number) - (student.np1 as number));
  const improved = deltas.filter((value) => value > 0).length;
  const same = deltas.filter((value) => value === 0).length;
  const dropped = deltas.filter((value) => value < 0).length;
  const averageDelta = mean(deltas);

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
        <TrendingUp size={17} className="mt-0.5 shrink-0 text-indigo-600" />
        <div>
          <div className="font-semibold text-slate-800">
            Análisis exploratorio · Parcial {selectedPartial === 2 ? 2 : 1}
          </div>
          <p className="text-xs text-slate-500">
            Métricas para observar relaciones en tus datos. No implican causalidad y se
            muestran solo cuando hay suficientes estudiantes.
          </p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ScatterIcon size={17} className="text-indigo-600" /> Asistencia y nota final
            </CardTitle>
            <p className="text-xs text-slate-500">
              Cada punto es un estudiante. La línea roja marca la nota mínima de 70 y la
              vertical el {ATTENDANCE_MIN_PCT}% de asistencia. Haz clic en un punto para
              abrir su ficha.
            </p>
          </CardHeader>
          <CardContent>
            {attendancePairs.length >= 10 ? (
              <>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis
                        type="number"
                        dataKey="x"
                        name="Asistencia"
                        unit="%"
                        domain={[0, 100]}
                        tick={{ fontSize: 11 }}
                      />
                      <YAxis
                        type="number"
                        dataKey="y"
                        name="Nota final"
                        domain={[0, 100]}
                        tick={{ fontSize: 11 }}
                      />
                      <ZAxis range={[55, 55]} />
                      <ReferenceLine y={70} stroke="#f43f5e" strokeDasharray="4 4" />
                      <ReferenceLine
                        x={ATTENDANCE_MIN_PCT}
                        stroke="#94a3b8"
                        strokeDasharray="4 4"
                      />
                      <Tooltip
                        cursor={{ strokeDasharray: '3 3' }}
                        formatter={(value, name) => [`${Number(value).toFixed(1)}%`, String(name)]}
                        labelFormatter={() => ''}
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const point = payload[0].payload as {
                            name: string;
                            carnet: string;
                            x: number;
                            y: number;
                          };
                          return (
                            <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs shadow-lg">
                              <div className="font-semibold text-slate-800">{point.name}</div>
                              <div className="text-slate-400 font-mono">{point.carnet}</div>
                              <div className="mt-1 text-slate-600">
                                Asistencia {fmtPercent(point.x, 1)}
                              </div>
                              <div className="text-slate-600">
                                Nota final {fmtNumber(point.y, 1)}
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Scatter
                        data={attendancePairs}
                        fill="#4f46e5"
                        cursor="pointer"
                        onClick={openStudent}
                      />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Relación: {attendanceCorrelation ? fmtNumber(attendanceCorrelation.r, 2) : '—'}
                  </span>
                  <span>{attendancePairs.length} estudiantes</span>
                </div>
              </>
            ) : (
              <EmptyData text="Se necesitan al menos 10 estudiantes con asistencia y nota final." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 size={17} className="text-indigo-600" /> Relación evaluación–nota
            </CardTitle>
            <p className="text-xs text-slate-500">
              Correlación de cada evaluación con la nota del parcial. Cerca de 1 indica
              que quienes rinden mejor en esa evaluación también tienen mejor nota global.
              Haz clic en una barra para abrir la evaluación.
            </p>
          </CardHeader>
          <CardContent>
            {correlations.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={correlations.map((row) => ({
                      id: row.id,
                      name: shortName(row.name),
                      r: row.correlation?.r ?? 0,
                    }))}
                    margin={{ top: 8, right: 12, left: 0, bottom: 28 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10 }}
                      interval={0}
                      angle={-22}
                      dy={8}
                      height={50}
                    />
                    <YAxis domain={[-1, 1]} tick={{ fontSize: 11 }} />
                    <ReferenceLine y={0} stroke="#94a3b8" />
                    <Tooltip
                      formatter={(value) => [Number(value).toFixed(2), 'Correlación']}
                    />
                    <Bar
                      dataKey="r"
                      radius={[4, 4, 0, 0]}
                      cursor="pointer"
                      onClick={openEvaluation}
                    >
                      {correlations.map((row) => (
                        <Cell
                          key={row.id}
                          fill={(row.correlation?.r ?? 0) >= 0 ? '#4f46e5' : '#f43f5e'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyData text="Se necesitan al menos 10 estudiantes con nota en la evaluación y en el parcial." />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Cambio entre parciales</CardTitle>
            <p className="text-xs text-slate-500">
              Comparación de las notas parciales de cada estudiante.
            </p>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3 text-center">
              <BigStat
                label="Mejoraron"
                value={improved}
                tone="emerald"
                to={studentsPath(classId, {
                  partial: ordinal,
                  delta: 'up',
                })}
              />
              <BigStat
                label="Se mantuvieron"
                value={same}
                tone="slate"
                to={studentsPath(classId, {
                  partial: ordinal,
                  delta: 'same',
                })}
              />
              <BigStat
                label="Bajaron"
                value={dropped}
                tone="rose"
                to={studentsPath(classId, {
                  partial: ordinal,
                  delta: 'down',
                })}
              />
            </div>
            <div className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Cambio promedio: <strong>{averageDelta === null ? '—' : `${averageDelta > 0 ? '+' : ''}${fmtNumber(averageDelta, 1)} pts`}</strong>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Dificultad y aprobación por evaluación</CardTitle>
            <p className="text-xs text-slate-500">
              Dificultad = promedio obtenido ÷ máximo posible. Haz clic en una fila
              para abrir la evaluación.
            </p>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Evaluación</TableHead>
                  <TableHead className="text-right">Dificultad</TableHead>
                  <TableHead className="text-right">≥60%</TableHead>
                  <TableHead className="text-right">Entregas</TableHead>
                  <TableHead className="w-8" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {evalRows.map((row) => (
                  <TableRow
                    key={row.id}
                    role="link"
                    tabIndex={0}
                    aria-label={`Abrir evaluación ${row.name}`}
                    onClick={() =>
                      navigate(
                        evaluationPath(classId, row.id, { partial: ordinal }),
                      )
                    }
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        navigate(
                          evaluationPath(classId, row.id, { partial: ordinal }),
                        );
                      }
                    }}
                    className="group cursor-pointer hover:bg-indigo-50/40"
                  >
                    <TableCell className="font-medium text-slate-700">{row.name}</TableCell>
                    <TableCell className="text-right font-mono">{fmtPercent(row.difficulty, 1)}</TableCell>
                    <TableCell className="text-right font-mono">{fmtPercent(row.passRate, 1)}</TableCell>
                    <TableCell className="text-right font-mono">{fmtPercent(row.delivery, 0)}</TableCell>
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
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function buildEvaluationRows(partial: PartialAnalysis) {
  return partial.evaluations
    .filter((evaluation) => evaluation.applied)
    .map((evaluation) => {
      const max = evaluation.max_score ?? 100;
      const pairs: { x: number; y: number }[] = [];
      let evaluated = 0;
      let passed = 0;
      for (const student of partial.students) {
        const score = gradeValueScore(student.grades[evaluation.position]);
        if (score === null) continue;
        evaluated += 1;
        if (max > 0 && (score / max) * 100 >= 60) passed += 1;
        if (student.np > 0) {
          pairs.push({ x: score, y: student.np });
        }
      }
      return {
        id: evaluation.id,
        name: evaluation.name,
        pairs,
        difficulty: evaluation.average !== null && max > 0 ? (evaluation.average / max) * 100 : null,
        passRate: evaluated > 0 ? (passed / evaluated) * 100 : null,
        delivery: partial.students.length > 0 ? (evaluated / partial.students.length) * 100 : null,
      };
    });
}

function BigStat({
  label,
  value,
  tone,
  to,
}: {
  label: string;
  value: number;
  tone: 'emerald' | 'rose' | 'slate';
  to?: string;
}) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-800',
    rose: 'bg-rose-50 text-rose-800',
    slate: 'bg-slate-50 text-slate-700',
  };
  const body = (
    <>
      <div className="text-2xl font-black">{value}</div>
      <div className="text-[10px] font-bold uppercase tracking-wider opacity-70">
        {label}
      </div>
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        aria-label={`Ver estudiantes: ${label}`}
        className={`group block rounded-xl px-3 py-4 transition-shadow hover:ring-2 hover:ring-indigo-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${tones[tone]}`}
      >
        {body}
      </Link>
    );
  }

  return <div className={`rounded-xl px-3 py-4 ${tones[tone]}`}>{body}</div>;
}

function EmptyData({ text }: { text: string }) {
  return (
    <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 text-center text-xs text-slate-500">
      {text}
    </div>
  );
}

function shortName(name: string): string {
  return name.length > 13 ? `${name.slice(0, 11)}…` : name;
}
