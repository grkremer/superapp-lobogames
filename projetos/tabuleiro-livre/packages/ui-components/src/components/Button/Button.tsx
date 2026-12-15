import { forwardRef, type ReactNode, type MouseEvent } from 'react';
import { Button as MuiButton, ButtonProps as MuiButtonProps, CircularProgress } from '@mui/material';

// Definir interface customizada que estende MUI
export interface ButtonProps extends MuiButtonProps {
    /** Variação do botão */
    variant?: 'text' | 'outlined' | 'contained';

    /** Cor do botão */
    color?: 'primary' | 'secondary' | 'error' | 'warning' | 'info' | 'success';

    /** Tamanho do botão */
    size?: 'small' | 'medium' | 'large';

    /** Se o botão está em estado de loading */
    loading?: boolean;

    /** Ícone à esquerda do texto */
    startIcon?: ReactNode;

    /** Ícone à direita do texto */
    endIcon?: ReactNode;

    /** Callback quando o botão é clicado */
    onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
}

// Componente com forwardRef e tipos
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    ({ loading = false, disabled, children, startIcon, ...props }, ref) => {
        return (
            <MuiButton
                ref={ref}
                disabled={disabled || loading}
                startIcon={loading ? <CircularProgress color="inherit" size={18} /> : startIcon}
                {...props}
            >
                {children}
            </MuiButton>
        );
    }
);

// Nome do componente para DevTools
Button.displayName = 'Button';