import { ArrowLeft, Download, FileSpreadsheet, FileText } from 'lucide-react';

import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { PageHeader } from '@/shared/components/PageHeader';
import { classTitle, partialLabel } from '@/features/classes/lib/format';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { EvaluationSummary } from '@/features/classes/contracts/gradebook';

export function EvaluationHeader({
  course,
  evaluation,
  ordinal,
  classId,
  locationSearch,
  onBack,
  onExportCsv,
  onExportPdf,
}: {
  course: CourseAnalysis;
  evaluation: EvaluationSummary;
  ordinal: 1 | 2;
  classId: string;
  locationSearch: string;
  onBack: () => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
}) {
  return (
    <PageHeader
      breadcrumbs={[
        { label: 'Inicio', to: '/' },
        {
          label: classTitle(course.metadata),
          to: `/classes/${classId}${locationSearch}`,
        },
        {
          label: partialLabel(ordinal),
          to: `/classes/${classId}/evaluations?partial=${ordinal}`,
        },
        { label: evaluation.name },
      ]}
      title={evaluation.name}
      description={`${evaluation.kind === 'exam' ? 'Examen · ' : ''}${partialLabel(ordinal)} · ${
        evaluation.applied
          ? 'Aplicada'
          : evaluation.all_zero
            ? 'Posiblemente no realizada (todos los puntajes en 0)'
            : 'Pendiente de aplicar'
      }`}
      actions={
        <>
          <Button variant="outline" className="gap-2" onClick={onBack}>
            <ArrowLeft size={15} /> Evaluaciones
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button className="gap-2 bg-indigo-600 hover:bg-indigo-500">
                <Download size={15} /> Exportar
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onExportPdf}>
                <FileText size={14} /> Reporte PDF
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onExportCsv}>
                <FileSpreadsheet size={14} /> Datos CSV
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      }
    />
  );
}
