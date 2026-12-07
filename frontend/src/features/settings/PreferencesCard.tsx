import { Check, List, Palette, Rows3, type LucideIcon } from 'lucide-react';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import {
  useDensity,
  type Density,
} from '@/shared/context/DensityContext';
import { cn } from '@/shared/lib/utils';

const OPTIONS: Array<{
  value: Density;
  label: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    value: 'comfortable',
    label: 'Cómoda',
    description: 'Más espacio entre filas. Ideal para leer con calma.',
    icon: Rows3,
  },
  {
    value: 'compact',
    label: 'Compacta',
    description: 'Más filas visibles. Ideal para revisar listas largas.',
    icon: List,
  },
];

export function PreferencesCard() {
  const { density, setDensity } = useDensity();

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Palette size={16} />
          </span>
          Apariencia
        </CardTitle>
        <CardDescription className="pl-10 text-xs">
          Ajusta cuánta información cabe en pantalla. Se aplica a listas, tablas
          y fichas.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div
          role="group"
          aria-label="Densidad de la interfaz"
          className="grid gap-2 sm:grid-cols-2"
        >
          {OPTIONS.map(({ value, label, description, icon: Icon }) => {
            const selected = density === value;

            return (
              <button
                key={value}
                type="button"
                aria-pressed={selected}
                onClick={() => setDensity(value)}
                className={cn(
                  'flex items-start gap-3 rounded-xl border p-3 text-left transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                  selected
                    ? 'border-indigo-300 bg-indigo-50/70 ring-1 ring-inset ring-indigo-200'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60',
                )}
              >
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border',
                    selected
                      ? 'border-indigo-200 bg-white text-indigo-600'
                      : 'border-slate-200 bg-slate-50 text-slate-400',
                  )}
                >
                  <Icon size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'text-sm font-semibold',
                        selected ? 'text-indigo-800' : 'text-slate-800',
                      )}
                    >
                      {label}
                    </span>
                    <span
                      className={cn(
                        'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                        selected
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-300 bg-white',
                      )}
                      aria-hidden
                    >
                      {selected ? <Check size={10} strokeWidth={3} /> : null}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500">
                    {description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
