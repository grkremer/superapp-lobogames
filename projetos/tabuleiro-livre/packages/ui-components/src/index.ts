// ============================================
// Componentes
// ============================================
export { Button } from './components/Button';
export type { ButtonProps } from './components/Button'


export { TextField } from './components/TextField';
export type { TextFieldProps } from './components/TextField';

export { PieceGlyph, PIECE_SHAPES, PIECE_CHARACTERS } from './components/PieceGlyph';
export type { PieceGlyphProps, PieceShape } from './components/PieceGlyph';

export { ColorField } from './components/ColorField';
export type { ColorFieldProps } from './components/ColorField';
export { normalizeHex } from './components/ColorField/hex';

export { QuantityField } from './components/QuantityField';
export type { QuantityFieldProps } from './components/QuantityField';

// ============================================
// Hooks
// ============================================
export { useThemeMode, AppThemeProvider } from './hooks'

export type {
    ThemeMode,
    ThemeModeContextType,
    AppThemeProviderProps
} from './hooks';

// ============================================
// Theme
// ============================================
export {
    lightTheme,
    darkTheme,
    theme
} from './theme';
export type { Theme } from './theme';

// ============================================
// Re-exportar MUI (opcional)
// ============================================
export * from '@mui/material';