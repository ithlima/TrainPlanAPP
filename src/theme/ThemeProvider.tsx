import { createContext, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { palettes, platePalettes } from './tokens';
import type { ColorPalette, PlatePalette, ResolvedColorScheme } from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface ThemeContextValue {
  readonly preference: ThemePreference;
  readonly scheme: ResolvedColorScheme;
  readonly colors: ColorPalette;
  readonly plate: PlatePalette;
  readonly setPreference: (next: ThemePreference) => void;
}

const DEFAULT_VALUE: ThemeContextValue = {
  preference: 'dark',
  scheme: 'dark',
  colors: palettes.dark,
  plate: platePalettes.dark,
  setPreference: () => undefined,
};

const ThemeContext = createContext<ThemeContextValue>(DEFAULT_VALUE);

export interface ThemeProviderProps {
  readonly children: ReactNode;
  readonly initialPreference?: ThemePreference;
}

export function ThemeProvider({ children, initialPreference = 'system' }: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>(initialPreference);

  const scheme: ResolvedColorScheme =
    preference === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      scheme,
      colors: palettes[scheme],
      plate: platePalettes[scheme],
      setPreference,
    }),
    [preference, scheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

export function useThemeColors(): ColorPalette {
  return useContext(ThemeContext).colors;
}

export function usePlatePalette(): PlatePalette {
  return useContext(ThemeContext).plate;
}
