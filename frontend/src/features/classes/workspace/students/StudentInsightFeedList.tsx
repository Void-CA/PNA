import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Card, CardContent } from '@/shared/ui/card';
import {
  attendancePath,
  evaluationPath,
  evaluationsPath,
  importsPath,
  studentsPath,
} from '@/features/classes/lib/paths';
import type {
  StudentInsight,
  StudentInsightLink,
  StudentInsightTone,
} from './studentInsightFeed';

const TONE_DOT: Record<StudentInsightTone, string> = {
  positive: 'bg-emerald-500',
  warning: 'bg-amber-400',
  negative: 'bg-rose-500',
  neutral: 'bg-slate-300',
  info: 'bg-indigo-500',
};

function linkTo(classId: string, link: StudentInsightLink): string {
  switch (link.kind) {
    case 'evaluation':
      return evaluationPath(classId, link.evaluationId, {
        partial: link.partial,
      });
    case 'evaluations':
      return evaluationsPath(classId, { partial: link.partial });
    case 'attendance':
      return attendancePath(classId, { partial: link.partial });
    case 'students':
      return studentsPath(classId, {
        partial: 'final',
        sort: 'final',
        dir: 'desc',
      });
    case 'imports':
      return importsPath(classId, { partial: link.partial });
  }
}

export function StudentInsightFeed({
  items,
  classId,
}: {
  items: StudentInsight[];
  classId: string;
}) {
  return (
    <Card>
      <CardContent className="p-[var(--card-pad)]">
        <h3 className="font-bold text-slate-900">Lectura del estudiante</h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Observaciones derivadas de las notas y asistencias disponibles. Las
          proyecciones no son predicciones.
        </p>

        {items.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-slate-200 px-3 py-4 text-sm text-slate-500">
            Todavía no hay suficientes datos para generar insights.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {items.map((item) => {
              const to = item.link ? linkTo(classId, item.link) : undefined;
              const content = (
                <>
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      TONE_DOT[item.tone]
                    }`}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-800">
                        {item.title}
                      </p>
                      {to && (
                        <ChevronRight
                          size={14}
                          className="mt-0.5 shrink-0 text-slate-300"
                          aria-hidden
                        />
                      )}
                    </div>
                    {item.detail && (
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                        {item.detail}
                      </p>
                    )}
                  </div>
                </>
              );

              return (
                <li key={item.id}>
                  {to ? (
                    <Link
                      to={to}
                      className="group flex gap-2.5 rounded-md px-1 py-3 transition-colors hover:bg-indigo-50/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      {content}
                    </Link>
                  ) : (
                    <div className="flex gap-2.5 px-1 py-3">{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
