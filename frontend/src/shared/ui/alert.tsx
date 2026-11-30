import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';

import { feedbackTone } from '@/shared/lib/feedback';
import { cn } from '@/shared/lib/utils';

const alertVariants = cva(
  'flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-sm',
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
      className={cn(alertVariants({ tone }), compact && 'px-3 py-2 text-xs', className)}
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

export { Alert, alertVariants };
