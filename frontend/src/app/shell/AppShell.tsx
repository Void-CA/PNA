import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  Archive,
  HelpCircle,
  Home,
  Settings2,
  UploadCloud,
} from 'lucide-react';

import { AppCredit } from '@/app/shell/AppCredit';
import { PnaLogo } from '@/shared/brand/PnaLogo';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip';
import { cn } from '@/shared/lib/utils';

const NAV_ITEMS = [
  { to: '/', label: 'Inicio', icon: Home, end: true },
  { to: '/import', label: 'Importar', icon: UploadCloud },
  { to: '/archive', label: 'Archivo', icon: Archive },
  { to: '/settings', label: 'Ajustes', icon: Settings2 },
  { to: '/help', label: 'Ayuda', icon: HelpCircle },
];

export function AppShell() {
  const location = useLocation();
  const isActive = (to: string) =>
    to === '/'
      ? location.pathname === '/' || location.pathname.startsWith('/classes')
      : location.pathname.startsWith(to);

  return (
    <TooltipProvider delayDuration={250}>
      <div className="min-h-screen bg-slate-50">
        <aside className="fixed inset-y-0 left-0 z-40 flex w-16 flex-col items-center border-r border-slate-800/80 bg-slate-950 py-4">
          <Link
            to="/"
            className="mb-6 flex h-10 w-10 items-center justify-center rounded-xl ring-offset-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            aria-label="PNA Inicio"
          >
            <PnaLogo className="h-9 w-9" />
          </Link>

          <nav className="flex flex-1 flex-col items-center gap-1.5">
            {NAV_ITEMS.map((item) => (
              <Tooltip key={item.to}>
                <TooltipTrigger asChild>
                  <Link
                    to={item.to}
                    aria-label={item.label}
                    aria-current={isActive(item.to) ? 'page' : undefined}
                    className={cn(
                      'flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors',
                      'hover:bg-white/10 hover:text-white',
                      isActive(item.to) &&
                        'bg-indigo-500/20 text-white ring-1 ring-inset ring-indigo-400/40',
                    )}
                  >
                    <item.icon size={19} />
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            ))}
          </nav>

          <div className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-600">
            PNA
          </div>
        </aside>

        <main className="ml-16 flex min-h-screen min-w-0 flex-col">
          <div className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col px-[clamp(16px,2vw,32px)] pt-6 md:pt-7">
            <div className="flex-1">
              <Outlet />
            </div>
            <AppCredit />
          </div>
        </main>
      </div>
    </TooltipProvider>
  );
}
