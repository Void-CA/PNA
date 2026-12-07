import {
  Archive,
  Loader2,
  MoreHorizontal,
  Pin,
  PinOff,
  Save,
  Trash2,
} from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { PageHeader } from '@/shared/components/PageHeader';
import { ExportMenu } from '@/features/classes/workspace/export/ExportMenu';
import { classTitle } from '@/features/classes/lib/format';
import type {
  ClassAnalytics,
  ClassProjection,
} from '@/features/classes/contracts/analytics';
import type { ClassMetadata } from '@/features/classes/contracts/metadata';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import type { PartialSelection } from '../contracts/selection';

export function ClassChromeHeader({
  metadata,
  course,
  selectedPartial,
  projection,
  analytics,
  isQuick,
  archived,
  pinned,
  savingQuick,
  onSaveQuick,
  onDiscard,
  onTogglePinned,
  onArchive,
  onRestore,
  onDelete,
}: {
  metadata: ClassMetadata;
  course: CourseAnalysis;
  selectedPartial: PartialSelection;
  projection: ClassProjection | null;
  analytics: ClassAnalytics | null;
  isQuick: boolean;
  archived: boolean;
  pinned: boolean;
  savingQuick: boolean;
  onSaveQuick: () => void;
  onDiscard: () => void;
  onTogglePinned: () => void;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
}) {
  return (
    <PageHeader
      breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: classTitle(metadata) }]}
      title={classTitle(metadata)}
      metadata={
        <>
          <Badge variant="secondary">{metadata.period ?? 'Sin periodo'}</Badge>
          <Badge variant="outline">{metadata.course_code ?? 'Sin código'}</Badge>
          <Badge variant="outline">{metadata.group_label ?? 'Sin grupo'}</Badge>
          <Badge variant="outline">
            {course.class.student_count} estudiantes
          </Badge>
          {metadata.year_label && <Badge variant="outline">{metadata.year_label}</Badge>}
          {metadata.program_label && (
            <Badge variant="info">{metadata.program_label}</Badge>
          )}
          {isQuick && <Badge variant="warning">Vista rápida</Badge>}
          {archived && <Badge variant="secondary">Archivada</Badge>}
        </>
      }
      actions={
        <>
          <ExportMenu
            course={course}
            partial={selectedPartial}
            projection={projection}
            analytics={analytics}
          />
          {isQuick ? (
            <>
              <Button
                onClick={onSaveQuick}
                disabled={savingQuick}
                className="gap-2 bg-indigo-600 hover:bg-indigo-500"
              >
                {savingQuick ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Save size={15} />
                )}
                Guardar
              </Button>
              <Button variant="outline" onClick={onDiscard}>
                Descartar
              </Button>
            </>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Más acciones">
                  <MoreHorizontal size={17} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {!archived && (
                  <DropdownMenuItem onClick={onTogglePinned}>
                    {pinned ? <PinOff size={15} /> : <Pin size={15} />}
                    {pinned ? 'Quitar de fijadas' : 'Fijar en inicio'}
                  </DropdownMenuItem>
                )}
                {archived ? (
                  <DropdownMenuItem onClick={onRestore}>
                    <Archive size={15} />
                    Restaurar a inicio
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={onArchive}>
                    <Archive size={15} />
                    Archivar clase
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem destructive onClick={onDelete}>
                  <Trash2 size={15} />
                  Eliminar clase
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </>
      }
    />
  );
}
