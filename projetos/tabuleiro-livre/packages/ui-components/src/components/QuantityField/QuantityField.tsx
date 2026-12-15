import { Box, Typography } from '@mui/material';
import { Button } from '../Button';
import { TextField } from '../TextField';

export interface QuantityFieldProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}

export function QuantityField({
  label,
  value,
  min = 0,
  max = 64,
  onChange,
}: QuantityFieldProps) {
  const set = (next: number) => {
    if (!Number.isFinite(next)) return;
    onChange(Math.min(max, Math.max(min, Math.round(next))));
  };

  return (
    <Box>
      <Typography component="span" variant="body2" sx={{ fontWeight: 800 }}>
        {label}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
        <Button
          aria-label={`Diminuir ${label}`}
          onClick={() => set(value - 1)}
          disabled={value <= min}
          variant="outlined"
          sx={{ minWidth: 48, minHeight: 48, fontSize: '1.4rem', px: 0 }}
        >
          −
        </Button>
        <TextField
          value={String(value)}
          onChange={(event) => {
            if (event.target.value.trim() === '') return;
            const parsed = Number(event.target.value);
            if (Number.isFinite(parsed)) set(parsed);
          }}
          slotProps={{
            htmlInput: {
              inputMode: 'numeric',
              'aria-label': label,
              style: { textAlign: 'center', fontWeight: 800 },
            },
          }}
          sx={{ width: 88 }}
        />
        <Button
          aria-label={`Aumentar ${label}`}
          onClick={() => set(value + 1)}
          disabled={value >= max}
          variant="outlined"
          sx={{ minWidth: 48, minHeight: 48, fontSize: '1.4rem', px: 0 }}
        >
          +
        </Button>
      </Box>
    </Box>
  );
}
