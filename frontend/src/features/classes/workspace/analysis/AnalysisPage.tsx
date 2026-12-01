import { useNavigate, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, TrendingUp } from 'lucide-react';

import { Button } from '@/shared/ui/button';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { partialLabel } from '@/features/classes/lib/format';
import { evaluationPath, studentPath } from '@/features/classes/lib/paths';
import { AttendanceScatterCard } from './AttendanceScatterCard';
import { ConsistencyTable } from './ConsistencyTable';
import { DeltaSummaryCard } from './DeltaSummaryCard';
import { EvaluationAnalyticsTable } from './EvaluationAnalyticsTable';
import { EvaluationOverviewTable } from './EvaluationOverviewTable';
import { ExamAnalyticsCard } from './ExamAnalyticsCard';
import { ProjectionTable } from './ProjectionTable';
import { NoPartialData, NotEnoughData } from './AnalysisEmpty';
import { useAnalysisData } from './useAnalysisData';

export function AnalysisPage() {
  const { course, classId, selectedPartial, detail } = useClassData();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const advanced = searchParams.get('advanced') === '1';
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

  const toggleAdvanced = () => {
    const next = new URLSearchParams(searchParams);
    if (advanced) next.delete('advanced');
    else next.set('advanced', '1');
    setSearchParams(next, { replace: true });
  };

  const stats = deltaStats!;
  const analysisLabel =
    selectedPartial === 'final' ? 'Vista final' : partialLabel(ordinal);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
        <div className="flex items-start gap-2">
          <TrendingUp size={17} className="mt-0.5 shrink-0 text-indigo-600" />
          <div>
            <div className="font-semibold text-slate-800">
              Análisis del curso · {analysisLabel}
            </div>
            <p className="text-xs text-slate-500">
              {advanced
                ? 'Asociación, consistencia y sensibilidad para explorar los datos. No implican causalidad.'
                : 'Primero las señales que requieren acción. El detalle estadístico está en «Análisis avanzado».'}
            </p>
          </div>
        </div>
        <Button
          variant={advanced ? 'default' : 'outline'}
          size="sm"
          className="gap-1.5"
          onClick={toggleAdvanced}
          aria-pressed={advanced}
        >
          <SlidersHorizontal size={14} />
          {advanced ? 'Ocultar avanzado' : 'Análisis avanzado'}
        </Button>
      </div>

      {advanced && (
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
      )}

      {analytics?.exam && <ExamAnalyticsCard exam={analytics.exam} />}

      {advanced ? (
        <EvaluationAnalyticsTable data={analytics} onOpen={openEvaluation} />
      ) : (
        <EvaluationOverviewTable data={analytics} onOpen={openEvaluation} />
      )}

      {advanced && (
        <ConsistencyTable
          rows={analytics?.consistency ?? []}
          onOpenStudent={openPartialStudent}
        />
      )}

      {selectedPartial !== 1 && (
        <ProjectionTable
          projection={detail?.analytics?.projection ?? null}
          analytics={analytics}
          hasPartial1={course.partial1 !== null}
          advanced={advanced}
          onOpenStudent={openProjectionStudent}
        />
      )}
    </div>
  );
}
