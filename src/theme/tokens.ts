export const colors = {
  background: '#0F172A',
  surface: '#1E293B',
  surfaceElevated: '#273549',
  surfaceBorder: '#334155',
  inputBackground: '#0B1220',
  primary: '#38BDF8',
  primaryText: '#0F172A',
  accentSoft: '#0C4A6E',
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  success: '#22C55E',
  successSurface: '#052E16',
  warning: '#FBBF24',
  warningSurface: '#451A03',
  danger: '#F87171',
  dangerSurface: '#450A0A',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
} as const;

export const typography = {
  titleSize: 28,
  headingSize: 20,
  bodySize: 15,
  captionSize: 13,
} as const;

export const touchTargets = {
  minSize: 44,
} as const;
