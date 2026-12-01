import { Link } from 'react-router-dom';
import { UploadCloud } from 'lucide-react';

import { Button } from '@/shared/ui/button';
import { partialLabel } from '@/features/classes/lib/format';
import type { PartialSelection } from '../../contracts/selection';

export function StudentsDataNotice({
  partial,
  missingPartial,
}: {
  partial: PartialSelection;
  missingPartial: 1 | 2 | null;
}) {
  if (!missingPartial) return null;

  const messages: string[] = [];

  if (missingPartial === 1 && partial !== 1) {
    messages.push(
      'Solo hay notas del segundo parcial. NP1 y la nota final necesitan el primer parcial.',
    );
  } else if (missingPartial) {
    messages.push(
      `Faltan las notas del ${partialLabel(missingPartial).toLowerCase()}.`,
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
      <p className="min-w-0 flex-1 leading-relaxed">{messages.join(' ')}</p>
      <Button asChild variant="outline" size="sm" className="gap-1.5">
        <Link to="/import">
          <UploadCloud size={13} />
          Importar archivos
        </Link>
      </Button>
    </div>
  );
}
