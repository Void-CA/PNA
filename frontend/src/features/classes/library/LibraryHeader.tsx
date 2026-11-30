import {
  BookOpen,
  CalendarCheck,
  TrendingUp,
  UploadCloud,
  Users,
} from 'lucide-react';

import { Alert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { PageHeader } from '@/shared/components/PageHeader';
import { StatCard } from '@/shared/components/StatCard';
import { fmtNumber, fmtPercent } from '@/shared/lib/format';
import type { ClassListItem } from '../contracts/class';

export function LibraryHeader({
  isArchived,
  classes,
  stats,
  stale,
  onImport,
  onReviewStale,
}: {
  isArchived: boolean;
  classes: ClassListItem[];
  stats: { students: number; average: number | null; attendance: number | null };
  stale: ClassListItem[];
  onImport: () => void;
  onReviewStale: () => void;
}) {
  return (
    <>
      <PageHeader
        eyebrow={isArchived ? 'Archivo' : undefined}
        title={isArchived ? 'Clases archivadas' : 'Inicio'}
        description={
          isArchived
            ? 'Clases fuera de tu pantalla principal. Restáuralas cuando las necesites.'
            : 'Tus clases activas, ordenadas por lo que estás revisando.'
        }
        breadcrumbs={
          isArchived
            ? [{ label: 'Inicio', to: '/' }, { label: 'Archivo' }]
            : undefined
        }
        actions={
          !isArchived ? (
            <Button
              onClick={onImport}
              className="gap-2 bg-indigo-600 hover:bg-indigo-500"
            >
              <UploadCloud size={16} />
              Importar archivos
            </Button>
          ) : undefined
        }
      />

      {!isArchived && classes.length > 0 && (
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard icon={BookOpen} label="Clases activas" value={String(classes.length)} />
          <StatCard
            icon={Users}
            label="Estudiantes"
            value={String(stats.students)}
            tone="blue"
          />
          <StatCard
            icon={TrendingUp}
            label="Promedio final"
            value={fmtNumber(stats.average, 1)}
            tone="emerald"
          />
          <StatCard
            icon={CalendarCheck}
            label="Asistencia media"
            value={fmtPercent(stats.attendance, 1)}
            tone="teal"
          />
        </div>
      )}

      {stale.length > 0 && (
        <Alert
          tone="warning"
          className="mb-5"
          title={
            stale.length === 1
              ? 'Hay una clase sin actividad reciente.'
              : `Hay ${stale.length} clases sin actividad reciente.`
          }
          actions={
            <Button variant="outline" onClick={onReviewStale}>
              Revisar
            </Button>
          }
        >
          Puedes archivarlas para mantener tu inicio limpio.
        </Alert>
      )}
    </>
  );
}
