import { FileSpreadsheet, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { importsPath } from '@/features/classes/lib/paths';
import type { PartialOrdinal } from './studentPartial';

export function StudentDataEmpty({
  title,
  description,
  classId,
  ordinal,
  compact = false,
  icon: Icon = FileSpreadsheet,
}: {
  title: string;
  description: string;
  classId: string;
  ordinal?: PartialOrdinal;
  compact?: boolean;
  icon?: LucideIcon;
}) {
  return (
    <Card className="border-dashed">
      <CardContent
        className={`flex flex-col items-center text-center ${
          compact ? 'py-8' : 'py-12'
        }`}
      >
        <div
          className={`flex items-center justify-center rounded-2xl bg-slate-100 text-slate-500 ${
            compact ? 'h-10 w-10' : 'h-14 w-14'
          }`}
        >
          <Icon size={compact ? 18 : 24} aria-hidden />
        </div>
        <h3 className="mt-3 text-sm font-bold text-slate-800">{title}</h3>
        <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
          {description}
        </p>
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link to={importsPath(classId, ordinal ? { partial: ordinal } : {})}>
            Importar parcial
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
