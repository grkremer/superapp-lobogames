import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Chip, Paper, Typography } from 'ui-components';
import { PRESET_FILTERS, PRESETS } from '../domain/presets.ts';
import { useGame } from '../state/useGame.ts';

export default function Games() {
  const { state, dispatch } = useGame();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<(typeof PRESET_FILTERS)[number]>('Todos');
  const visible = PRESETS.filter((preset) => filter === 'Todos' || preset.category === filter).sort((a, b) =>
    a.name.localeCompare(b.name, 'pt'),
  );

  return (
    <Box data-testid="games-screen">
      <Typography variant="h4" component="h2" sx={{ mb: 1, fontSize: { xs: '1.5rem', md: '2.125rem' } }}>
        Jogos disponíveis
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2, maxWidth: 720 }}>
        Cada jogo só monta tamanho, peças e posição inicial. As regras ficam com quem está na mesa.
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
        {PRESET_FILTERS.map((item) => (
          <Chip key={item} label={item} color={filter === item ? 'primary' : 'default'} onClick={() => setFilter(item)} />
        ))}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' }, gap: 1.5 }}>
        {visible.map((preset) => {
          const selected = state.draft.presetId === preset.id;
          return (
            <Paper
              key={preset.id}
              component="button"
              type="button"
              data-testid={`preset-${preset.id}`}
              onClick={() => {
                dispatch({ type: 'draft/applyPreset', presetId: preset.id });
                navigate('/');
              }}
              sx={{
                textAlign: 'left',
                p: 1.75,
                cursor: 'pointer',
                border: '2px solid',
                borderColor: selected ? 'primary.main' : 'transparent',
                font: 'inherit',
                color: 'inherit',
              }}
            >
              <Typography variant="overline" color="primary">
                {preset.category}
              </Typography>
              <Typography variant="h6">{preset.name}</Typography>
              <Typography variant="body2" color="text.secondary">
                {preset.blurb}
              </Typography>
              {selected ? (
                <Typography variant="body2" sx={{ mt: 1, fontWeight: 800 }} color="primary">
                  No tabuleiro
                </Typography>
              ) : null}
            </Paper>
          );
        })}
      </Box>
    </Box>
  );
}
