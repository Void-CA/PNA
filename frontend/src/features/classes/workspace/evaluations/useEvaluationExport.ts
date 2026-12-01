import { useToast } from '@/shared/context/ToastContext';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { EvaluationDistribution } from '@/features/classes/lib/evaluationDistribution';
import { exportEvaluationCsv, exportEvaluationPdf } from './export';

export function useEvaluationExport(
  course: CourseAnalysis | null,
  ordinal: 1 | 2,
  evaluationId: string | null,
  distribution: EvaluationDistribution | null,
) {
  const toast = useToast();

  const exportCsv = async () => {
    if (!course || !evaluationId) return;
    try {
      const saved = await exportEvaluationCsv(
        course,
        ordinal,
        evaluationId,
        distribution,
      );
      if (saved) toast.push('CSV de la evaluación generado');
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo exportar',
        'error',
      );
    }
  };

  const exportPdf = async () => {
    if (!course || !evaluationId) return;
    try {
      const saved = await exportEvaluationPdf(
        course,
        ordinal,
        evaluationId,
        distribution,
      );
      if (saved) toast.push('Reporte de la evaluación generado');
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo exportar',
        'error',
      );
    }
  };

  return { exportCsv, exportPdf };
}
