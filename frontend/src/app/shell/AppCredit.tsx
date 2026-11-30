import { openUrl } from '@tauri-apps/plugin-opener';
import { Github, Globe } from 'lucide-react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';

const LINKS = [
  { url: 'https://github.com/Void-CA', label: 'GitHub de Ari Castillo', icon: Github },
  { url: 'https://acastillo.net', label: 'Sitio web de Ari Castillo', icon: Globe },
] as const;

export function AppCredit() {
  return (
    <footer className="mt-8 flex items-center justify-center gap-2 border-t border-slate-200/70 pt-3 pb-4 text-[11px] text-slate-500">
      <span>© {new Date().getFullYear()} Ari Castillo</span>
      <span aria-hidden="true" className="text-slate-300">
        ·
      </span>
      <div className="flex items-center gap-0.5">
        {LINKS.map(({ url, label, icon: Icon }) => (
          <Tooltip key={url}>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={label}
                onClick={() => {
                  void openUrl(url).catch((error) =>
                    console.error('No se pudo abrir el enlace', error),
                  );
                }}
                className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-indigo-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <Icon size={14} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top">{label}</TooltipContent>
          </Tooltip>
        ))}
      </div>
    </footer>
  );
}
