import { StyleSheet } from 'react-native';
import type { ViewStyle } from 'react-native';

export type ResolvedColorScheme = 'light' | 'dark';

export interface ColorPalette {
  readonly background: string;
  readonly surface: string;
  readonly surfaceElevated: string;
  readonly surfaceBorder: string;
  readonly inputBackground: string;
  readonly primary: string;
  readonly primaryText: string;
  readonly accentSoft: string;
  readonly textPrimary: string;
  readonly textSecondary: string;
  readonly success: string;
  readonly successSurface: string;
  readonly warning: string;
  readonly warningSurface: string;
  readonly danger: string;
  readonly dangerSurface: string;
}

export interface PlatePalette {
  readonly surface: string;
  readonly ink: string;
  readonly muted: string;
  readonly line: string;
  readonly fill: string;
  readonly accent: string;
  readonly onAccent: string;
}

/**
 * Paleta oficial do AcadMarjor orientada pela referência do Lovable:
 * "Ferro, giz e o verde da anilha de 10 kg".
 */
export const palettes: Readonly<Record<ResolvedColorScheme, ColorPalette>> = {
  light: {
    background: '#f5f6f6',
    surface: '#ffffff',
    surfaceElevated: '#e6e8e9',
    surfaceBorder: '#dde0e1',
    inputBackground: '#e9ebec',
    primary: '#0a7d45',
    primaryText: '#ffffff',
    accentSoft: '#dcfce7',
    textPrimary: '#111415',
    textSecondary: '#545b5f',
    success: '#0a7d45',
    successSurface: '#dcfce7',
    warning: '#8a5200',
    warningSurface: '#fbefd5',
    danger: '#c8102e',
    dangerSurface: '#fee2e2',
  },
  dark: {
    background: '#0d0f10',
    surface: '#191c1e',
    surfaceElevated: '#24282a',
    surfaceBorder: '#2c3134',
    inputBackground: '#24282a',
    primary: '#3edb86',
    primaryText: '#06140c',
    accentSoft: '#0f2d1e',
    textPrimary: '#f2f4f4',
    textSecondary: '#9ea7ab',
    success: '#3edb86',
    successSurface: '#0f2d1e',
    warning: '#f2b544',
    warningSurface: '#3a2c0f',
    danger: '#ff6b61',
    dangerSurface: '#3b1210',
  },
};

/**
 * Superfície "Ferro" para o cartão principal do próximo treino / sessão ativa.
 * Permanece escura em ambos os temas para criar contraste visual imediato.
 */
export const platePalettes: Readonly<Record<ResolvedColorScheme, PlatePalette>> = {
  light: {
    surface: '#15181a',
    ink: '#f4f6f6',
    muted: '#a9b1b5',
    line: '#2e3437',
    fill: '#24292c',
    accent: '#3edb86',
    onAccent: '#06140c',
  },
  dark: {
    surface: '#1e2325',
    ink: '#f4f6f6',
    muted: '#a9b1b5',
    line: '#353c40',
    fill: '#2a3033',
    accent: '#3edb86',
    onAccent: '#06140c',
  },
};

/** Export estático padrão (escuro) para compatibilidade com estilos legados em StyleSheet. */
export const colors: ColorPalette = palettes.dark;

export const hairline = StyleSheet.hairlineWidth;

export const spacing = {
  xs: 4,
  sm: 8,
  item: 12,
  md: 16,
  margin: 20,
  lg: 24,
  group: 32,
  xl: 32,
  pause: 48,
} as const;

export const radii = {
  sm: 10,
  md: 14,
  control: 14,
  lg: 20,
  card: 20,
  hero: 26,
  full: 999,
} as const;

export function innerRadius(outer: number, inset: number): number {
  return Math.max(0, outer - inset);
}

export const typography = {
  heroNumber: 56,
  titleSize: 30,
  headingSize: 21,
  itemTitleSize: 17,
  bodySize: 15,
  captionSize: 13,
} as const;

export const fonts = {
  displayBold: 'BigShouldersDisplay_700Bold',
  display: 'BigShouldersDisplay_800ExtraBold',
  displayBlack: 'BigShouldersDisplay_900Black',
} as const;

export const READABLE_WIDTH = 640;

export const TAB_BAR_CLEARANCE = 112;

export const readableContentStyle: ViewStyle = {
  width: '100%',
  maxWidth: READABLE_WIDTH,
  alignSelf: 'center',
};

export const touchTargets = {
  minSize: 44,
  primaryButton: 54,
  inputHeight: 52,
} as const;

/** Elevação sutil e anel de borda adaptados por tema. */
export function getCardElevation(scheme: ResolvedColorScheme): ViewStyle {
  if (scheme === 'dark') {
    return {
      borderWidth: hairline,
      borderColor: 'rgba(255,255,255,0.10)',
    };
  }
  return {
    borderWidth: hairline,
    borderColor: 'rgba(17,20,21,0.08)',
    shadowColor: '#111415',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  };
}
