import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { ChevronDown, X } from 'lucide-react';

import { feedbackTone } from '@/shared/lib/feedback';
import { cn } from '@/shared/lib/utils';

/**
 * Superficie y tono compartidos. Sin layout a propósito: Alert es una fila
 * (icono + contenido) y CollapsibleAlert apila encabezado y detalle. Mezclar
 * ambos layouts deja el detalle como una columna suelta al expandir.
 */
const alertVariants = cva(
  'rounded-xl border text-sm shadow-sm',
  {
    variants: {
      tone: {
        info: feedbackTone.info.surfaceClass,
        success: feedbackTone.success.surfaceClass,
        warning: feedbackTone.warning.surfaceClass,
        error: feedbackTone.error.surfaceClass,
      },
    },
    defaultVariants: {
      tone: 'info',
    },
  },
);

export interface AlertProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'>,
    VariantProps<typeof alertVariants> {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  onDismiss?: () => void;
  compact?: boolean;
}

function Alert({
  tone = 'info',
  title,
  actions,
  onDismiss,
  compact = false,
  className,
  children,
  ...props
}: AlertProps) {
  const style = feedbackTone[tone ?? 'info'];
  const Icon = style.icon;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className={cn(
        alertVariants({ tone }),
        'flex items-start gap-3 px-4 py-3',
        compact && 'px-3 py-2 text-xs',
        className,
      )}
      {...props}
    >
      <Icon
        size={compact ? 15 : 17}
        className={cn('mt-0.5 shrink-0', style.iconClass)}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        {title ? (
          <div className={cn('font-semibold text-slate-900', compact && 'text-xs')}>
            {title}
          </div>
        ) : null}
        {children ? (
          <div className={cn('text-slate-700', title && 'mt-0.5')}>{children}</div>
        ) : null}
        {actions ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">{actions}</div>
        ) : null}
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 rounded-md p-0.5 text-slate-500 transition-colors hover:bg-white/70 hover:text-slate-700"
          aria-label="Cerrar aviso"
        >
          <X size={14} />
        </button>
      ) : null}
    </div>
  );
}

export interface CollapsibleAlertProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'>,
    VariantProps<typeof alertVariants> {
  title: React.ReactNode;
  defaultOpen?: boolean;
  compact?: boolean;
}

/**
 * Aviso que arranca colapsado: el resumen queda visible y el detalle aparece
 * solo cuando el usuario lo pide. Pensado para advertencias que no deben
 * competir con el contenido principal.
 */
function CollapsibleAlert({
  tone = 'warning',
  title,
  defaultOpen = false,
  compact = false,
  className,
  children,
  ...props
}: CollapsibleAlertProps) {
  const [open, setOpen] = React.useState(defaultOpen);
  const contentId = React.useId();
  const style = feedbackTone[tone ?? 'warning'];
  const Icon = style.icon;

  return (
    <div
      className={cn(alertVariants({ tone }), 'overflow-hidden p-0', className)}
      {...props}
    >
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-controls={contentId}
        className={cn(
          'flex w-full items-start gap-3 px-4 py-3 text-left text-sm transition-colors hover:bg-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-400/60',
          compact && 'gap-2.5 px-3 py-2 text-xs',
        )}
      >
        <Icon
          size={compact ? 15 : 17}
          className={cn('mt-0.5 shrink-0', style.iconClass)}
          aria-hidden
        />
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              'block font-semibold text-slate-900',
              compact && 'text-xs',
            )}
          >
            {title}
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 pt-0.5 text-[11px] font-semibold text-slate-600">
          {open ? 'Ocultar' : 'Ver detalle'}
          <ChevronDown
            size={14}
            className={cn('transition-transform', open && 'rotate-180')}
            aria-hidden
          />
        </span>
      </button>
      <div
        id={contentId}
        hidden={!open}
        className={cn(
          'max-w-2xl px-4 pb-3 pl-[2.8125rem] pt-1 text-slate-700',
          compact && 'px-3 pb-2.5 pl-[2.3125rem] text-xs',
          // Después de text-xs: tailwind-merge descarta leading-* si va antes.
          'leading-relaxed',
        )}
      >
        {children}
      </div>
    </div>
  );
}

export { Alert, alertVariants, CollapsibleAlert };
