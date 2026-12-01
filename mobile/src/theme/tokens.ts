/** Regatta design tokens. See docs/build-plan.md §6. */

export const palette = {
  navy: '#0B1F3A',
  navyDeep: '#06142A',
  navyRaised: '#102A4C',
  navyLine: '#1D3A61',
  orange: '#FF5A1F',
  orangeBright: '#FF6A33',
  white: '#FFFFFF',
  mist: '#F4F6FA',
  steel: '#5B6B82',
  steelLight: '#9FB0C8',
  hairline: '#E1E6EE',
  success: '#1F9D6B',
  warn: '#E5A100',
  danger: '#D7263D',
} as const;

export type ColorScheme = 'light' | 'dark';

export interface ThemeColors {
  bg: string;
  surface: string;
  surfaceAlt: string;
  navy: string;
  accent: string;
  onAccent: string;
  text: string;
  textMuted: string;
  textOnNavy: string;
  border: string;
  success: string;
  warn: string;
  danger: string;
  tabBar: string;
  overlay: string;
}

export const colors: Record<ColorScheme, ThemeColors> = {
  light: {
    bg: palette.mist,
    surface: palette.white,
    surfaceAlt: '#EAEFF6',
    navy: palette.navy,
    accent: palette.orange,
    onAccent: palette.white,
    text: palette.navy,
    textMuted: palette.steel,
    textOnNavy: palette.white,
    border: palette.hairline,
    success: palette.success,
    warn: palette.warn,
    danger: palette.danger,
    tabBar: palette.white,
    overlay: 'rgba(6, 20, 42, 0.55)',
  },
  dark: {
    bg: palette.navyDeep,
    surface: palette.navyRaised,
    surfaceAlt: '#0C2140',
    navy: palette.navy,
    accent: palette.orangeBright,
    onAccent: palette.white,
    text: '#F2F5FA',
    textMuted: palette.steelLight,
    textOnNavy: palette.white,
    border: palette.navyLine,
    success: '#35B583',
    warn: '#F0B428',
    danger: '#E9475C',
    tabBar: '#0A1D38',
    overlay: 'rgba(0, 0, 0, 0.6)',
  },
};

export const space = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32, xxxl: 48 } as const;

export const radius = { chip: 8, card: 14, sheet: 20, pill: 999 } as const;

export const motion = { press: 120, transition: 220, undoMs: 6000 } as const;

/** The signature racing stripe: skewed double bar. */
export const stripe = { skewDeg: -12, thick: 6, thin: 2, gap: 3 } as const;
