import { Badge } from '@/shared/ui/badge';
import { cn } from '@/shared/lib/utils';
import {
  PERFORMANCE_LEVEL_BADGE_CLASSES,
  PERFORMANCE_LEVEL_HINTS,
  PERFORMANCE_LEVEL_LABELS,
  type PartialPerformanceLevel,
} from '@/features/classes/lib/performanceLevel';

export function PerformanceLevelBadge({
  level,
  title,
  className,
}: {
  level: PartialPerformanceLevel;
  title?: string;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      title={title ?? PERFORMANCE_LEVEL_HINTS[level]}
      className={cn(
        'whitespace-nowrap px-2 py-0.5',
        PERFORMANCE_LEVEL_BADGE_CLASSES[level],
        className,
      )}
    >
      {PERFORMANCE_LEVEL_LABELS[level]}
    </Badge>
  );
}
