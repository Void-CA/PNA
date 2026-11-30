import { useNavigate } from 'react-router-dom';
import { TrendingUp } from 'lucide-react';

import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { partialLabel } from '@/features/classes/lib/format';
import { evaluationPath, studentPath } from '@/features/classes/lib/paths';
import { AttendanceScatterCard } from './AttendanceScatterCard';
import { ConsistencyTable } from './ConsistencyTable';
import { DeltaSummaryCard } from './DeltaSummaryCard';
import { EvaluationAnalyticsTable } from './EvaluationAnalyticsTable';
import { ProjectionTable } from './ProjectionTable';
import { NoPartialData, NotEnoughData } from './AnalysisEmpty';
import { useAnalysisData } from './useAnalysisData';

export function AnalysisPage() {
  const { course, classId, selectedPartial, detail } = useClassData();
  const navigate = useNavigate();
  const {
    ordinal,
    partial,
    attendancePairs,
    attendanceCorrelation,
    deltaStats,
  } = useAnalysisData(course, selectedPartial);

  if (!course) return null;
  if (course.class.student_count < 10) return <NotEnoughData />;
  if (!partial) return <NoPartialData />;

  const openStudent = (entry: unknown) => {
    const carnet = (entry as { payload?: { carnet?: string } } | undefined)
      ?.payload?.carnet;
    if (carnet) navigate(studentPath(classId, carnet, { partial: ordinal }));
  };

  const analytics =
    detail?.analytics == null
      ? null
      : ordinal === 1
        ? detail.analytics.partial1
        : detail.analytics.partial2;

  const openEvaluation = (id: string) => {
    navigate(evaluationPath(classId, id, { partial: ordinal }));
  };

  const openProjectionStudent = (carnet: string) => {
    navigate(studentPath(classId, carnet, { partial: 2 }));
  };

  const openPartialStudent = (carnet: string) => {
    navigate(studentPath(classId, carnet, { partial: ordinal }));
  };

  const stats = deltaStats!;

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
        <TrendingUp size={17} className="mt-0.5 shrink-0 text-indigo-600" />
        <div>
          <div className="font-semibold text-slate-800">
            Análisis exploratorio · {partialLabel(ordinal)}
          </div>
          <p className="text-xs text-slate-500">
            Métricas para observar relaciones en tus datos. No implican causalidad y se
            muestran solo cuando hay suficientes estudiantes.
          </p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <AttendanceScatterCard
          pairs={attendancePairs}
          correlation={attendanceCorrelation}
          onOpenStudent={openStudent}
        />
        <DeltaSummaryCard
          classId={classId}
          ordinal={ordinal}
          improved={stats.improved}
          same={stats.same}
          dropped={stats.dropped}
          averageDelta={stats.averageDelta}
        />
      </div>

      <EvaluationAnalyticsTable data={analytics} onOpen={openEvaluation} />

      <ConsistencyTable
        rows={analytics?.consistency ?? []}
        onOpenStudent={openPartialStudent}
      />

      {selectedPartial !== 1 && (
        <ProjectionTable
          projection={detail?.analytics?.projection ?? null}
          onOpenStudent={openProjectionStudent}
        />
      )}
    </div>
  );
}
