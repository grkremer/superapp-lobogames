import { Components, Theme } from '@mui/material/styles';

export const components: Components<Theme> = {
    MuiButton: {
        styleOverrides: {
            root: {
                borderRadius: 12,
                padding: '10px 18px',
                fontSize: '1rem',
                fontWeight: 800,
                '&:focus-visible': {
                    outline: '3px solid #E0B12A',
                    outlineOffset: 2,
                },
            },
            sizeLarge: {
                fontSize: '1.05rem',
                padding: '12px 22px',
                minHeight: 48,
            },
            contained: {
                boxShadow: 'none',
                '&:hover': {
                    boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                },
            },
        },
        defaultProps: {
            disableElevation: true,
        },
    },
    MuiIconButton: {
        styleOverrides: {
            root: {
                '&:focus-visible': {
                    outline: '3px solid #E0B12A',
                    outlineOffset: 2,
                },
            },
        },
    },
    MuiCard: {
        styleOverrides: {
            root: {
                borderRadius: 16,
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
            },
        },
    },
    MuiPaper: {
        styleOverrides: {
            rounded: {
                borderRadius: 16,
            },
        },
    },
    MuiTextField: {
        styleOverrides: {
            root: {
                '& .MuiOutlinedInput-root': {
                    borderRadius: 12,
                },
            },
        },
        defaultProps: {
            variant: 'outlined',
        },
    },
    MuiChip: {
        styleOverrides: {
            root: {
                borderRadius: 999,
                fontWeight: 700,
            },
        },
    },
};