/**
 * Sistema visual compartido por los reportes PDF de PNA.
 *
 * Un solo acento estructural (indigo) y neutros slate. Los colores semánticos
 * se reservan para estados: aprobado/conserva, reprobado/sin derecho,
 * atención/condicional, riesgoso y sin datos.
 */

export type RGB = [number, number, number];

export type Tone =
  | 'accent'
  | 'emerald'
  | 'rose'
  | 'amber'
  | 'orange'
  | 'slate'
  | 'sky';

export function hexToRgb(hex: string): RGB {
  const normalized = hex.replace('#', '');
  const value =
    normalized.length === 3
      ? normalized
          .split('')
          .map((part) => `${part}${part}`)
          .join('')
      : normalized;
  const parsed = Number.parseInt(value, 16);
  return [(parsed >> 16) & 255, (parsed >> 8) & 255, parsed & 255];
}

export const COLORS = {
  ink: hexToRgb('#0f172a'),
  body: hexToRgb('#334155'),
  muted: hexToRgb('#64748b'),
  faint: hexToRgb('#94a3b8'),
  hairline: hexToRgb('#e2e8f0'),
  surface: hexToRgb('#f8fafc'),
  white: hexToRgb('#ffffff'),
  accent: hexToRgb('#4f46e5'),
  accentDeep: hexToRgb('#3730a3'),
  accentSoft: hexToRgb('#eef2ff'),
  emerald: hexToRgb('#047857'),
  emeraldSoft: hexToRgb('#ecfdf5'),
  rose: hexToRgb('#be123c'),
  roseSoft: hexToRgb('#fff1f2'),
  amber: hexToRgb('#b45309'),
  amberSoft: hexToRgb('#fffbeb'),
  orange: hexToRgb('#c2410c'),
  orangeSoft: hexToRgb('#fff7ed'),
  slate: hexToRgb('#475569'),
  slateSoft: hexToRgb('#f1f5f9'),
  sky: hexToRgb('#0369a1'),
  skySoft: hexToRgb('#f0f9ff'),
} as const;

export const TONE_COLORS: Record<Tone, RGB> = {
  accent: COLORS.accent,
  emerald: COLORS.emerald,
  rose: COLORS.rose,
  amber: COLORS.amber,
  orange: COLORS.orange,
  slate: COLORS.slate,
  sky: COLORS.sky,
};

export const TONE_SOFT: Record<Tone, RGB> = {
  accent: COLORS.accentSoft,
  emerald: COLORS.emeraldSoft,
  rose: COLORS.roseSoft,
  amber: COLORS.amberSoft,
  orange: COLORS.orangeSoft,
  slate: COLORS.slateSoft,
  sky: COLORS.skySoft,
};

export const TYPE = {
  display: 22,
  h1: 15,
  h2: 11,
  h3: 9,
  body: 8.5,
  small: 7.5,
  micro: 6.5,
  kpi: 15,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
} as const;

export interface PageMargins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const PAGE: Record<'portrait' | 'landscape', PageMargins> = {
  portrait: { top: 56, right: 48, bottom: 44, left: 48 },
  landscape: { top: 52, right: 40, bottom: 40, left: 40 },
};

export const TABLE = {
  fontSize: 7,
  headFontSize: 7,
  cellPadding: 3,
  lineWidth: 0.4,
} as const;
