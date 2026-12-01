import { createContext, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { colors, type ColorScheme, type ThemeColors } from './tokens';

interface Theme {
  scheme: ColorScheme;
  c: ThemeColors;
}

const ThemeContext = createContext<Theme>({ scheme: 'light', c: colors.light });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme: ColorScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return <ThemeContext.Provider value={{ scheme, c: colors[scheme] }}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
