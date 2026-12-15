import {
  TextField as MuiTextField,
  TextFieldProps as MuiTextFieldProps,
} from '@mui/material';
import { forwardRef } from 'react';

export interface TextFieldProps extends Omit<MuiTextFieldProps, 'variant'> {
  /** Variação do campo */
  variant?: 'outlined' | 'filled' | 'standard';
}

export const TextField = forwardRef<HTMLDivElement, TextFieldProps>(
  ({ variant = 'outlined', ...props }, ref) => {
    return <MuiTextField variant={variant} ref={ref} {...props} />;
  }
);

TextField.displayName = 'TextField';