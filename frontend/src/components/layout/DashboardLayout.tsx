import React from 'react';
import {
  CalendarCheck,
  GraduationCap,
  HelpCircle,
  Home,
  Settings,
  UploadCloud,
} from 'lucide-react';

import { Button } from '../ui/button';
import { cn } from '../../lib/utils';

export type AppSection = 'library' | 'import' | 'class' | 'help' | 'settings';

interface DashboardLayoutProps {
  children: React.ReactNode;
  activeSection: AppSection;
  onNavigate: (section: 'library' | 'import' | 'help' | 'settings') => void;
  onImport: () => void;
}

const NAV_ITEMS = [
  { id: 'library' as const, label: 'Inicio', icon: Home },
  { id: 'import' as const, label: 'Importar', icon: CalendarCheck },
  { id: 'help' as const, label: 'Ayuda', icon: HelpCircle },
  { id: 'settings' as const, label: 'Ajustes', icon: Settings },
];

export function DashboardLayout({
  children,
  activeSection,
  onNavigate,
  onImport,
}: DashboardLayoutProps) {
  const isHome = activeSection === 'library' || activeSection === 'class';

  return (
    <div className="min-h-screen bg-slate-50/60 flex flex-col w-full">
      <header className="fixed top-0 inset-x-0 z-30 h-16 bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950 border-b border-slate-800 shadow-lg shadow-slate-900/10">
        <div className="max-w-7xl mx-auto h-full px-4 md:px-8 flex items-center gap-6">
          <button
            onClick={() => onNavigate('library')}
            className="flex items-center gap-3 text-left"
          >
            <div className="bg-indigo-600 text-white p-2 rounded-xl shadow-lg shadow-indigo-900/40">
              <GraduationCap size={22} />
            </div>
            <div className="hidden sm:block">
              <div className="text-sm font-black tracking-widest text-white">PNA</div>
              <div className="text-[10px] text-slate-400 -mt-0.5">
                Notas y asistencia
              </div>
            </div>
          </button>

          <nav className="flex items-center gap-1 ml-2 md:ml-6">
            {NAV_ITEMS.map((item) => {
              const active =
                item.id === 'library' ? isHome : activeSection === item.id;
              return (
                <Button
                  key={item.id}
                  variant="ghost"
                  onClick={() => onNavigate(item.id)}
                  className={cn(
                    'h-10 px-3 md:px-4 rounded-full gap-2 font-medium transition-all',
                    active
                      ? 'bg-indigo-500/20 text-white ring-1 ring-inset ring-indigo-400/40 hover:bg-indigo-500/25'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white',
                  )}
                >
                  <item.icon size={17} />
                  <span className="hidden md:inline">{item.label}</span>
                </Button>
              );
            })}
          </nav>

          <div className="ml-auto">
            <Button
              onClick={onImport}
              className="h-10 px-4 md:px-5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-900/40 transition-all font-medium gap-2"
            >
              <UploadCloud size={18} />
              <span className="hidden sm:inline">Importar archivos</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 pt-16">
        <div className="max-w-7xl mx-auto p-5 md:p-8 animate-in fade-in duration-300">
          {children}
        </div>
      </main>
    </div>
  );
}
