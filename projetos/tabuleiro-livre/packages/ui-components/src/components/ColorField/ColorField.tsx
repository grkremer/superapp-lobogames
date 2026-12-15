import { Box, Typography } from '@mui/material';
import { useState, type ChangeEvent } from 'react';
import { TextField } from '../TextField';
import { normalizeHex } from './hex';

export interface ColorFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export function ColorField({ label, value, onChange }: ColorFieldProps) {
  const [text, setText] = useState(value);
  const [prev, setPrev] = useState(value);
  if (value !== prev) {
    setPrev(value);
    setText(value);
  }

  const safe = normalizeHex(value) ?? '#888888';

  return (
    <Box>
      <Typography component="span" variant="body2" sx={{ fontWeight: 800 }}>
        {label}
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mt: 0.5 }}>
        <Box
          component="input"
          type="color"
          aria-label={label}
          value={safe}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            const next = normalizeHex(event.target.value);
            if (!next) return;
            setText(next);
            onChange(next);
          }}
          sx={{
            width: 48,
            height: 48,
            padding: 0,
            border: '2px solid',
            borderColor: 'divider',
            borderRadius: 2,
            background: 'transparent',
            cursor: 'pointer',
          }}
        />
        <TextField
          value={text}
          size="small"
          aria-label={`${label} em hexadecimal`}
          onChange={(event) => {
            const nextText = event.target.value;
            setText(nextText);
            const next = normalizeHex(nextText);
            if (next) onChange(next);
          }}
          sx={{ width: 120 }}
        />
      </Box>
    </Box>
  );
}
