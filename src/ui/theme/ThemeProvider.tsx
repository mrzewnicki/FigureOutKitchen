import React, {createContext, useContext, useMemo} from 'react';

import {darkColors, type ColorPalette} from './colors';
import {duration, radius, spacing, typography} from './tokens';

export interface Theme {
  colors: ColorPalette;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
  duration: typeof duration;
  isDark: boolean;
}

const ThemeContext = createContext<Theme | undefined>(undefined);

/**
 * Domyślnie zawsze dark mode (docs/07-ui-ux.md).
 * Paleta jasna (`lightColors`) zostaje w `colors.ts` pod przyszłe ustawienie.
 */
export function ThemeProvider({children}: {children: React.ReactNode}) {
  const theme = useMemo<Theme>(
    () => ({
      colors: darkColors,
      spacing,
      radius,
      typography,
      duration,
      isDark: true,
    }),
    [],
  );

  return (
    <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return theme;
}
