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
  exportAttendanceCsv,
  exportAttendancePdf,
  exportClassCsv,
  exportClassPdf,
  exportPartialCsv,
} from './classExports';
import type { CourseAnalysis } from '@/features/classes/contracts/course';

interface ExportMenuProps {
  course: CourseAnalysis;
  partial: 1 | 2 | 'final';
}

export function ExportMenu({ course, partial }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(
    null,
  );

  const run = async (action: () => Promise<boolean>) => {
    setBusy(true);
    setMessage(null);
    try {
      const saved = await action();
      if (saved) {
        setMessage({ text: 'Archivo guardado' });
      }
    } catch (caught) {
      setMessage({
        text: caught instanceof Error ? caught.message : 'No se pudo exportar',
        error: true,
      });
    } finally {
      setBusy(false);
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <Button
        variant="outline"
        onClick={() => setOpen((value) => !value)}
        disabled={busy}
        className="gap-2"
      >
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
        Exportar
        <ChevronDown size={13} />
      </Button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white shadow-xl z-40 overflow-hidden">
          <MenuItem
            icon={FileText}
            label="Reporte de clase (PDF)"
            onClick={() => run(() => exportClassPdf(course))}
          />
          <MenuItem
            icon={FileSpreadsheet}
            label="Notas finales (CSV)"
            onClick={() => run(() => exportClassCsv(course))}
          />
          {partial !== 'final' && (
            <>
              <div className="h-px bg-slate-100" />
              <MenuItem
                icon={FileSpreadsheet}
                label={`Notas del parcial ${partial} (CSV)`}
                onClick={() => run(() => exportPartialCsv(course, partial))}
              />
              <MenuItem
                icon={FileSpreadsheet}
                label={`Asistencia del parcial ${partial} (CSV)`}
                onClick={() => run(() => exportAttendanceCsv(course, partial))}
              />
              <MenuItem
                icon={FileText}
                label={`Asistencia del parcial ${partial} (PDF)`}
                onClick={() => run(() => exportAttendancePdf(course, partial))}
              />
            </>
          )}
        </div>
      )}

      {message && (
        <div
          className={`absolute right-0 top-full mt-1 text-[11px] font-semibold whitespace-nowrap ${
            message.error ? 'text-rose-600' : 'text-emerald-600'
          }`}
        >
          {message.text}
        </div>
      )}
    </div>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof FileText;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-slate-700 hover:bg-indigo-50 hover:text-indigo-800 text-left"
    >
      <Icon size={15} className="text-slate-400" />
      {label}
    </button>
  );
}
