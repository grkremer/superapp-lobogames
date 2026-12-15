import { ThemeProvider, CssBaseline } from '@mui/material';
import { useState, useMemo, ReactNode } from 'react';
import { darkTheme, lightTheme } from '../theme';
import { ThemeMode, ThemeModeContext } from './themeContext';


export interface AppThemeProviderProps {
  children: ReactNode;
  defaultMode?: ThemeMode;
}

export const AppThemeProvider = ({
  children,
  defaultMode = 'dark',
}: AppThemeProviderProps) => {
  const [mode, setMode] = useState<ThemeMode>(defaultMode);

  const toggleTheme = () => {
    setMode((prevMode) => (prevMode === 'light' ? 'dark' : 'light'));
  };

  const setThemeMode = (newMode: ThemeMode) => {
    setMode(newMode);
  };

  const theme = useMemo(() => (mode === 'light' ? lightTheme : darkTheme), [mode]);

  const contextValue = useMemo(
    () => ({
      mode,
      toggleTheme,
      setTheme: setThemeMode,
    }),
    [mode]
  );

  return (
    <ThemeModeContext.Provider value={contextValue}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ThemeModeContext.Provider>
  );
};
