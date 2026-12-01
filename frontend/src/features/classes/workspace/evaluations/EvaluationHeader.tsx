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
import type { EvaluationRole } from '@/features/classes/contracts/analytics';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { EvaluationSummary } from '@/features/classes/contracts/gradebook';
import type {
  DistributionState,
  MaxConfidence,
} from '@/features/classes/lib/evaluationDistribution';

export function EvaluationHeader({
  course,
  evaluation,
  ordinal,
  classId,
  locationSearch,
  role,
  state,
  maxConfidence,
  onBack,
  onExportCsv,
  onExportPdf,
}: {
  course: CourseAnalysis;
  evaluation: EvaluationSummary;
  ordinal: 1 | 2;
  classId: string;
  locationSearch: string;
  role: EvaluationRole;
  state: DistributionState;
  maxConfidence: MaxConfidence;
  onBack: () => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
}) {
  const isComponent = role === 'component';
  const status = isComponent
    ? 'Componente · semántica propia'
    : statusLabel(state, maxConfidence);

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
      description={`${evaluation.kind === 'exam' ? 'Examen · ' : ''}${partialLabel(ordinal)} · ${status}`}
      actions={
        <>
          <Button variant="outline" className="gap-2" onClick={onBack}>
            <ArrowLeft size={15} /> Evaluaciones
          </Button>
          {!isComponent && (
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
          )}
        </>
      }
    />
  );
}

function statusLabel(
  state: DistributionState,
  maxConfidence: MaxConfidence,
): string {
  let base: string;

  switch (state) {
    case 'all_zero':
      base = 'Todos en 0 · revisar fuente';
      break;
    case 'no_numeric_data':
      base = 'Sin notas numéricas';
      break;
    case 'max_unknown':
      base = 'Máximo desconocido';
      break;
    case 'insufficient':
      base = 'Muestra insuficiente';
      break;
    case 'single_value':
      base = 'Valor único';
      break;
    case 'concentrated':
      base = 'Aplicada · distribución concentrada';
      break;
    case 'valid':
      base = 'Aplicada';
      break;
    default:
      base = 'Sin notas';
  }

  return maxConfidence === 'inferred' ? `${base} · máximo inferido` : base;
}
