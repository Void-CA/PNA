import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { useDensity } from '@/shared/context/DensityContext';

export function PreferencesCard() {
  const { density, setDensity } = useDensity();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Preferencias</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-sm font-semibold text-slate-800">
              Densidad de la interfaz
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Compacta muestra más información; cómoda deja más aire.
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              onClick={() => setDensity('comfortable')}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                density === 'comfortable'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Cómoda
            </button>
            <button
              onClick={() => setDensity('compact')}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                density === 'compact'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Compacta
            </button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
