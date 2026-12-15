import { createTheme, Theme } from '@mui/material/styles';
import { components } from './components';
import { typography } from './typography';
import { darkPalette, lightPalette } from './palette';

export const lightTheme: Theme = createTheme({
    palette: lightPalette,
    typography,
    components,
    spacing: 8,
    shape: {
        borderRadius: 12,
    },
});

export const darkTheme: Theme = createTheme({
    palette: darkPalette,
    typography,
    components,
    spacing: 8,
    shape: {
        borderRadius: 12,
    },
});

// Exportar tema padrão
export const theme = darkTheme;

// Re-exportar tipos úteis
export type { Theme } from '@mui/material/styles';