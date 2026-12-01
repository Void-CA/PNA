import { Badge } from '@/shared/ui/badge';
import { cn } from '@/shared/lib/utils';
import type { ProjectionStatus } from '@/features/classes/contracts/analytics';
import {
  PROJECTION_BADGE_CLASSES,
  PROJECTION_DOT_CLASSES,
  PROJECTION_HINTS,
  PROJECTION_LABELS,
} from '@/features/classes/lib/projection';

export function ProjectionStatusBadge({
  status,
  showHint = true,
  className,
}: {
  status: ProjectionStatus;
  showHint?: boolean;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      title={showHint ? PROJECTION_HINTS[status] : undefined}
      className={cn(
        'gap-1.5 whitespace-nowrap px-2 py-0.5',
        PROJECTION_BADGE_CLASSES[status],
        className,
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 shrink-0 rounded-full',
          PROJECTION_DOT_CLASSES[status],
        )}
        aria-hidden
      />
      {PROJECTION_LABELS[status]}
    </Badge>
  );
}
