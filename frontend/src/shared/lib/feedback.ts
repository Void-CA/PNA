import {
  AlertTriangle,
  CheckCircle2,
  Info,
  XCircle,
  type LucideIcon,
} from 'lucide-react';

export type FeedbackTone = 'info' | 'success' | 'warning' | 'error';

interface FeedbackToneStyle {
  icon: LucideIcon;
  iconClass: string;
  accentClass: string;
  label: string;
}

/**
 * Única fuente de verdad para la semántica visual de avisos y toasts.
 *
 * - error: falló una operación y no se puede continuar.
 * - warning: hace falta una acción del usuario o hay riesgo de datos.
 * - info: contexto o comportamiento automático.
 * - success: confirmación de una acción.
 */
export const feedbackTone: Record<FeedbackTone, FeedbackToneStyle> = {
  info: {
    icon: Info,
    iconClass: 'text-blue-600',
    accentClass: 'border-l-blue-400',
    label: 'Información',
  },
  success: {
    icon: CheckCircle2,
    iconClass: 'text-emerald-600',
    accentClass: 'border-l-emerald-500',
    label: 'Listo',
  },
  warning: {
    icon: AlertTriangle,
    iconClass: 'text-amber-600',
    accentClass: 'border-l-amber-500',
    label: 'Atención',
  },
  error: {
    icon: XCircle,
    iconClass: 'text-rose-600',
    accentClass: 'border-l-rose-500',
    label: 'Error',
  },
};
