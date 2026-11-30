import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { useToast } from '@/shared/context/ToastContext';
import { updatePartial } from '@/features/classes/api';
import type { PartialStatus } from '@/features/classes/contracts/analytics';
import type { PartialInfo } from '@/features/classes/contracts/class';

interface Draft {
  status: PartialStatus;
  plannedTotal: string;
}

export function PartialPlanCard({
  partials,
  reload,
}: {
  partials: PartialInfo[];
  reload: () => Promise<void>;
}) {
  const toast = useToast();
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [saving, setSaving] = useState<number | null>(null);

  useEffect(() => {
    setDrafts(
      Object.fromEntries(
        partials.map((partial) => [
          partial.id,
          {
            status: partial.status,
            plannedTotal:
              partial.planned_total === null ? '' : String(partial.planned_total),
          },
        ]),
      ),
    );
  }, [partials]);

  const updateDraft = (id: number, patch: Partial<Draft>) => {
    setDrafts((current) => ({
      ...current,
      [id]: { ...current[id], ...patch },
    }));
  };

  const save = async (partial: PartialInfo) => {
    const draft = drafts[partial.id];
    if (!draft) return;

    const raw = draft.plannedTotal.trim();
    const plannedTotal = raw === '' ? null : Number(raw.replace(',', '.'));
    if (plannedTotal !== null && (!Number.isFinite(plannedTotal) || plannedTotal <= 0)) {
      toast.push('El total planificado debe ser un número positivo.', 'error');
      return;
    }

    setSaving(partial.id);
    try {
      await updatePartial(partial.id, draft.status, plannedTotal);
      toast.push(`${partial.label} actualizado`);
      await reload();
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo actualizar el parcial',
        'error',
      );
    } finally {
      setSaving(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Plan del parcial</CardTitle>
        <p className="text-xs text-slate-500">
          Declara cuántos puntos esperas en cada parcial y si sigue en curso. Así PNA
          puede distinguir puntos pendientes de notas definitivas; sin este dato, la
          concentración y las proyecciones se muestran como provisionales.
        </p>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Parcial</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Total planificado</TableHead>
              <TableHead className="text-right">Acción</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {partials.map((partial) => {
              const draft = drafts[partial.id];
              const busy = saving === partial.id;
              return (
                <TableRow key={partial.id}>
                  <TableCell className="font-semibold text-slate-800">
                    {partial.label}
                  </TableCell>
                  <TableCell>
                    <select
                      aria-label={`Estado de ${partial.label}`}
                      value={draft?.status ?? partial.status}
                      onChange={(event) =>
                        updateDraft(partial.id, {
                          status: event.target.value as PartialStatus,
                        })
                      }
                      className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      <option value="open">En curso</option>
                      <option value="closed">Cerrado</option>
                    </select>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Input
                        aria-label={`Total planificado de ${partial.label}`}
                        type="number"
                        min={1}
                        step={1}
                        inputMode="decimal"
                        placeholder="Ej. 100"
                        value={draft?.plannedTotal ?? ''}
                        onChange={(event) =>
                          updateDraft(partial.id, {
                            plannedTotal: event.target.value,
                          })
                        }
                        className="h-9 w-28"
                      />
                      <span className="text-xs text-slate-400">pts</span>
                      {(draft?.plannedTotal ?? '').trim() === '' && (
                        <Badge variant="outline">Sin declarar</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      disabled={busy}
                      onClick={() => save(partial)}
                    >
                      {busy ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Check size={14} />
                      )}
                      Guardar
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <p className="px-4 py-3 text-[11px] text-slate-500">
          Cerrar un parcial no recalcula notas: solo indica que no se esperan más
          evaluaciones. El total planificado se usa para estimar los puntos que
          faltan; no reemplaza el total declarado por el archivo.
        </p>
      </CardContent>
    </Card>
  );
}
