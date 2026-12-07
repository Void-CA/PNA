import { useState } from 'react';
import {
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
} from 'lucide-react';

import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { useToast } from '@/shared/context/ToastContext';
import { partialLabel } from '@/features/classes/lib/format';
import {
  exportAttendanceCsv,
  exportAttendancePdf,
  exportClassCsv,
  exportClassPdf,
  exportPartialCsv,
} from './classExports';
import type {
  ClassAnalytics,
  ClassProjection,
} from '@/features/classes/contracts/analytics';
import type { CourseAnalysis } from '@/features/classes/contracts/course';

interface ExportMenuProps {
  course: CourseAnalysis;
  partial: 1 | 2 | 'final';
  projection: ClassProjection | null;
  analytics: ClassAnalytics | null;
}

export function ExportMenu({
  course,
  partial,
  projection,
  analytics,
}: ExportMenuProps) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const ordinal = partial === 'final' ? null : partial;

  const run = async (action: () => Promise<boolean>) => {
    setBusy(true);
    try {
      const saved = await action();
      if (saved) toast.push('Archivo guardado');
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo exportar',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={busy} className="gap-2">
          {busy ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <Download size={15} />
          )}
          Exportar
          <ChevronDown size={13} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuItem
          onSelect={() =>
            void run(() => exportClassPdf(course, projection, analytics))
          }
        >
          <FileText size={15} className="text-slate-500" aria-hidden />
          Informe ejecutivo (PDF)
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => void run(() => exportClassCsv(course, projection))}
        >
          <FileSpreadsheet size={15} className="text-slate-500" aria-hidden />
          Notas finales (CSV)
        </DropdownMenuItem>
        {ordinal !== null && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() =>
                void run(() => exportPartialCsv(course, ordinal, projection))
              }
            >
              <FileSpreadsheet size={15} className="text-slate-500" aria-hidden />
              Notas del {partialLabel(ordinal).toLowerCase()} (CSV)
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                void run(() => exportAttendanceCsv(course, ordinal))
              }
            >
              <FileSpreadsheet size={15} className="text-slate-500" aria-hidden />
              Asistencia del {partialLabel(ordinal).toLowerCase()} (CSV)
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                void run(() => exportAttendancePdf(course, ordinal))
              }
            >
              <FileText size={15} className="text-slate-500" aria-hidden />
              Asistencia del {partialLabel(ordinal).toLowerCase()} (PDF)
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
