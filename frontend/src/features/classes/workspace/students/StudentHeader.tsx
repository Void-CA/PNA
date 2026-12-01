import { ChevronLeft, ChevronRight, Download } from 'lucide-react';

import { Button } from '@/shared/ui/button';
import { PageHeader } from '@/shared/components/PageHeader';
import { ProjectionStatusBadge } from '@/features/classes/components/ProjectionStatusBadge';
import { classTitle } from '@/features/classes/lib/format';
import type { ProjectionStatus } from '@/features/classes/contracts/analytics';
import type { StudentPageData } from './useStudentPageData';

export function StudentHeader({
  data,
  classId,
  query,
  onNavigate,
  onReport,
}: {
  data: StudentPageData;
  classId: string;
  query: string;
  onNavigate: (carnet: string) => void;
  onReport: () => void;
}) {
  const { course, student, previous, next } = data;
  const projectionStatus: ProjectionStatus | null =
    data.projection?.status ??
    (student.final_is_definitive ? 'definitive' : null);

  return (
    <PageHeader
      breadcrumbs={[
        { label: 'Inicio', to: '/' },
        { label: classTitle(course.metadata), to: `/classes/${classId}${query}` },
        { label: 'Estudiantes', to: `/classes/${classId}/students${query}` },
        { label: student.name },
      ]}
      title={student.name}
      description={`${student.carnet}${student.program ? ` · ${student.program}` : ''}`}
      metadata={
        projectionStatus ? (
          <>
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
              Proyección
            </span>
            <ProjectionStatusBadge status={projectionStatus} />
          </>
        ) : undefined
      }
      actions={
        <>
          <Button
            variant="outline"
            size="icon"
            disabled={!previous}
            title="Estudiante anterior"
            aria-label="Estudiante anterior"
            onClick={() => previous && onNavigate(previous.carnet)}
          >
            <ChevronLeft size={17} />
          </Button>
          <Button
            variant="outline"
            size="icon"
            disabled={!next}
            title="Estudiante siguiente"
            aria-label="Estudiante siguiente"
            onClick={() => next && onNavigate(next.carnet)}
          >
            <ChevronRight size={17} />
          </Button>
          <Button
            onClick={onReport}
            className="gap-2 bg-indigo-600 hover:bg-indigo-500"
          >
            <Download size={15} />
            Reporte PDF
          </Button>
        </>
      }
    />
  );
}


