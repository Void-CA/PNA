import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

import { cn } from '@/shared/lib/utils';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface PageHeaderProps {
  breadcrumbs?: BreadcrumbItem[];
  eyebrow?: string;
  title: string;
  description?: string;
  metadata?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({
  breadcrumbs,
  eyebrow,
  title,
  description,
  metadata,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn('mb-5', className)}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav
          className="mb-2 flex flex-wrap items-center gap-1 text-xs text-slate-500"
          aria-label="Ruta de navegación"
        >
          {breadcrumbs.map((item, index) => (
            <span key={`${item.label}-${index}`} className="flex items-center gap-1">
              {index > 0 && <ChevronRight size={12} className="text-slate-300" />}
              {item.to ? (
                <Link
                  to={item.to}
                  className="hover:text-indigo-700 transition-colors"
                >
                  {item.label}
                </Link>
              ) : (
                <span className="text-slate-700 font-medium">{item.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}

      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          {eyebrow && (
            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-indigo-600">
              {eyebrow}
            </div>
          )}
          <h1 className="text-2xl md:text-[28px] font-black tracking-tight text-slate-900 leading-tight mt-0.5">
            {title}
          </h1>
          {description && (
            <p className="text-sm text-slate-500 mt-1 max-w-3xl">{description}</p>
          )}
          {metadata && <div className="mt-2 flex flex-wrap items-center gap-1.5">{metadata}</div>}
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2 md:shrink-0 md:justify-end">
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}
