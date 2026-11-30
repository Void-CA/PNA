import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { fmtNumber } from '@/shared/lib/format';
import { studentsPath } from '@/features/classes/lib/paths';
import { BigStat } from './AnalysisUi';

export function DeltaSummaryCard({
  classId,
  ordinal,
  improved,
  same,
  dropped,
  averageDelta,
}: {
  classId: string;
  ordinal: 1 | 2;
  improved: number;
  same: number;
  dropped: number;
  averageDelta: number | null;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Cambio entre parciales</CardTitle>
        <p className="text-xs text-slate-500">
          Comparación de las notas parciales de cada estudiante.
        </p>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-3 text-center">
          <BigStat
            label="Mejoraron"
            value={improved}
            tone="emerald"
            to={studentsPath(classId, { partial: ordinal, delta: 'up' })}
          />
          <BigStat
            label="Se mantuvieron"
            value={same}
            tone="slate"
            to={studentsPath(classId, { partial: ordinal, delta: 'same' })}
          />
          <BigStat
            label="Bajaron"
            value={dropped}
            tone="rose"
            to={studentsPath(classId, { partial: ordinal, delta: 'down' })}
          />
        </div>
        <div className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          Cambio promedio:{' '}
          <strong>
            {averageDelta === null
              ? '—'
              : `${averageDelta > 0 ? '+' : ''}${fmtNumber(averageDelta, 1)} pts`}
          </strong>
        </div>
      </CardContent>
    </Card>
  );
}
