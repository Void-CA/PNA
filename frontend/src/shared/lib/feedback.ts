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
  /** Superficie tintada + borde del mismo tono; nunca es el único indicador. */
  surfaceClass: string;
  label: string;
}

/**
 * Única fuente de verdad para la semántica visual de avisos y toasts.
 *
 * - error: falló una operación y no se puede continuar.
 * - warning: hace falta una acción del usuario o hay riesgo de datos.
 * - info: contexto o comportamiento automático.
 * - success: confirmación de una acción.
 *
 * El tono se comunica con icono, texto y superficie; el color solo refuerza.
 */
export const feedbackTone: Record<FeedbackTone, FeedbackToneStyle> = {
  info: {
    icon: Info,
    iconClass: 'text-blue-600',
    surfaceClass: 'border-blue-200 bg-blue-50/70',
    label: 'Información',
  },
  success: {
    icon: CheckCircle2,
    iconClass: 'text-emerald-600',
    surfaceClass: 'border-emerald-200 bg-emerald-50/70',
    label: 'Listo',
  },
  warning: {
    icon: AlertTriangle,
    iconClass: 'text-amber-600',
    surfaceClass: 'border-amber-200 bg-amber-50/70',
    label: 'Atención',
  },
  error: {
    icon: XCircle,
    iconClass: 'text-rose-600',
    surfaceClass: 'border-rose-200 bg-rose-50/70',
    label: 'Error',
  },
};
