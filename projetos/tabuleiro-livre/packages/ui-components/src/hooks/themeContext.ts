import { createContext, useContext } from "react";


export type ThemeMode = 'light' | 'dark';


export interface ThemeModeContextType {
    mode: ThemeMode;
    toggleTheme: () => void;
    setTheme: (mode: ThemeMode) => void;
}

export const ThemeModeContext = createContext<ThemeModeContextType | undefined>(undefined);

export const useThemeMode = () => {
    const context = useContext(ThemeModeContext);
    if (!context) {
        throw new Error('useThemeMode deve ser usado dentro de AppThemeProvider');
    }
    return context;
};