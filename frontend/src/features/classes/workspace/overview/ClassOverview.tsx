import { ClipboardList } from 'lucide-react';

import { Card, CardContent } from '@/shared/ui/card';
import { partialLabel } from '@/features/classes/lib/format';
import type { ClassAnalytics } from '@/features/classes/contracts/analytics';
import type { CourseAnalysis } from '@/features/classes/contracts/course';

import { FinalOverview } from './FinalOverview';
import { PartialOverview } from './PartialOverview';

interface ClassOverviewProps {
  classId: string;
  course: CourseAnalysis;
  partial: 1 | 2 | 'final';
  analytics: ClassAnalytics | null;
}

export function ClassOverview({
  classId,
  course,
  partial,
  analytics,
}: ClassOverviewProps) {
  const analysis = partial === 1 ? course.partial1 : partial === 2 ? course.partial2 : null;
  const attendance = partial === 1 ? course.attendance1 : partial === 2 ? course.attendance2 : null;

  if (partial === 'final') {
    return <FinalOverview classId={classId} course={course} />;
  }

  if (!analysis) {
    return (
      <EmptyPanel
        title={`${partialLabel(partial)} sin datos`}
        text="Importa las notas de este parcial para ver el resumen."
      />
    );
  }

  return (
    <PartialOverview
      classId={classId}
      course={course}
      analysis={analysis}
      attendance={attendance}
      ordinal={partial}
      analytics={partial === 1 ? analytics?.partial1 ?? null : analytics?.partial2 ?? null}
      projection={analytics?.projection ?? null}
    />
  );
}

function EmptyPanel({ title, text }: { title: string; text: string }) {
  return (
    <Card className="border-dashed">
      <CardContent className="py-16 text-center">
        <FolderPlaceholder />
        <h3 className="text-lg font-bold text-slate-800 mt-4">{title}</h3>
        <p className="text-sm text-slate-500 mt-1">{text}</p>
      </CardContent>
    </Card>
  );
}

function FolderPlaceholder() {
  return (
    <div className="mx-auto h-14 w-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
      <ClipboardList size={26} />
    </div>
  );
}
