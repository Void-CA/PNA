import { Card, CardContent } from '@/shared/ui/card';
import { Badge } from '@/shared/ui/badge';
import type { PreviewGroup } from '@/features/imports/contracts';
import { FileRow } from './FileRow';
import { useImportWizard } from './useImportWizard';

type Wizard = ReturnType<typeof useImportWizard>;

export function ImportGroupCard({
  group,
  wizard,
}: {
  group: PreviewGroup;
  wizard: Wizard;
}) {
  const groupFiles = wizard.groupFiles(group);
  if (groupFiles.length === 0) return null;

  const groupIncluded = groupFiles.filter(
    (file) => wizard.included[file.path],
  ).length;

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardContent className="p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900">
              {group.metadata.course_name ?? 'Asignatura sin nombre'}
            </h2>
            <div className="text-xs text-slate-500 mt-0.5">
              {group.metadata.period ?? 'Sin periodo'} ·{' '}
              {group.metadata.course_code ?? 'Sin código'} ·{' '}
              {group.metadata.group_label ?? 'Sin grupo'}
              {group.metadata.program_label
                ? ` · ${group.metadata.program_label}`
                : ''}
            </div>
          </div>
          <Badge variant="secondary">
            {groupIncluded} de {groupFiles.length} archivo
            {groupFiles.length === 1 ? '' : 's'}
          </Badge>
        </div>

        <div className="space-y-3">
          {groupFiles.map((file) => (
            <FileRow
              key={file.path}
              file={file}
              ordinal={wizard.assignments[file.path] ?? 0}
              included={!!wizard.included[file.path]}
              allowOlder={!!wizard.allowOlder[file.path]}
              onChange={(ordinal) => wizard.assignPartial(file.path, ordinal)}
              onToggleInclude={(value) => wizard.toggleIncluded(file.path, value)}
              onToggleAllowOlder={(value) =>
                wizard.toggleAllowOlder(file.path, value)
              }
              onRemove={() => wizard.removeFile(file.path)}
              warningsOpen={!!wizard.expandedWarnings[file.path]}
              onToggleWarnings={() => wizard.toggleWarnings(file.path)}
              onOpenClass={wizard.openClass}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
