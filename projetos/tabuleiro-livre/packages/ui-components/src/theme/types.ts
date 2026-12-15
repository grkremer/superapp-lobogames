import { Theme } from '@mui/material/styles';

// Estender o tema do MUI se necessário
declare module '@mui/material/styles' {
    interface CustomTheme extends Theme {
        customProperty?: string;
    }

    interface CustomThemeOptions {
        customProperty?: string;
    }

    export function createTheme(options?: CustomThemeOptions): CustomTheme;
}

// Tipos customizados de cores
export interface CustomPalette {
    brand: {
        primary: string;
        secondary: string;
        accent: string;
    };
}

// Tipos de breakpoints customizados
export type Breakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl';