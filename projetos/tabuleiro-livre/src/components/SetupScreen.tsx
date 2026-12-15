import Add from '@mui/icons-material/Add';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import {
  Box,
  Button,
  ColorField,
  FormControlLabel,
  Paper,
  PieceGlyph,
  PIECE_CHARACTERS,
  PIECE_SHAPES,
  QuantityField,
  Step,
  StepButton,
  Stepper,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from 'ui-components';
import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { BLOCKER_ID, type PieceDraft } from '../domain/types.ts';
import { allPlayersHavePieces, canRemoveType, previewMarks, previewPieces } from '../domain/draft.ts';
import { useGame } from '../state/useGame.ts';
import { BoardView } from './BoardView.tsx';

const STEPS = ['Tamanho e jogadores', 'Peças', 'Tabuleiro'] as const;

export function SetupScreen() {
  const { state, dispatch } = useGame();
  const navigate = useNavigate();
  const { draft, step } = state;
  const playing = draft.players.filter((player) => player.plays);
  const canCustomizeBoard = allPlayersHavePieces(draft);

  return (
    <Box data-testid="config-screen">
      <Typography variant="h4" component="h2" sx={{ mb: 1, fontSize: { xs: '1.5rem', md: '2.125rem' } }}>
        Customizar o tabuleiro
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2, maxWidth: 720 }}>
        Escolha o tamanho, os jogadores e as peças. Os jogos prontos ficam no menu Jogos.
      </Typography>
      <Stepper nonLinear activeStep={step} alternativeLabel sx={{ mb: 3, '& .MuiStepLabel-label': { fontSize: { xs: 12, sm: 14 } } }}>
        {STEPS.map((label, index) => (
          <Step key={label} disabled={index === 2 && !canCustomizeBoard}>
            <StepButton
              disabled={index === 2 && !canCustomizeBoard}
              onClick={() => {
                if (index === 2 && !canCustomizeBoard) return;
                dispatch({ type: 'draft/setStep', step: index as 0 | 1 | 2 });
              }}
            >
              {label}
            </StepButton>
          </Step>
        ))}
      </Stepper>

      {step === 0 ? (
        <Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" sx={{ mb: 1.5 }}>
                Tamanho
              </Typography>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <QuantityField
                  label="Linhas"
                  value={draft.rows}
                  min={1}
                  max={8}
                  onChange={(rows) => dispatch({ type: 'draft/setSize', rows, cols: draft.cols })}
                />
                <QuantityField
                  label="Colunas"
                  value={draft.cols}
                  min={1}
                  max={8}
                  onChange={(cols) => dispatch({ type: 'draft/setSize', rows: draft.rows, cols })}
                />
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                De 1×1 até 8×8. Retângulos, como o 6×7 do Ligue 4, também servem.
              </Typography>
            </Paper>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" sx={{ mb: 1.5 }}>
                Jogadores
              </Typography>
              <ToggleButtonGroup
                exclusive
                value={playing.length}
                onChange={(_, value: number | null) => {
                  if (value) dispatch({ type: 'draft/setPlayerCount', count: value });
                }}
                aria-label="Número de jogadores"
              >
                {[2, 3, 4].map((count) => (
                  <ToggleButton key={count} value={count} sx={{ minWidth: 64, minHeight: 48, fontWeight: 800 }}>
                    {count}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              <FormControlLabel
                sx={{ display: 'flex', mt: 1 }}
                control={
                  <Switch
                    checked={draft.players.some((player) => player.id === BLOCKER_ID)}
                    onChange={(event) => dispatch({ type: 'draft/setBlockers', enabled: event.target.checked })}
                  />
                }
                label="Incluir peças de bloqueio"
              />
            </Paper>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mt: 2 }}>
            {playing.map((person, index) => (
              <Paper key={person.id} sx={{ p: 2 }}>
                <TextField
                  label="Nome"
                  fullWidth
                  value={person.name}
                  onChange={(event) =>
                    dispatch({ type: 'draft/updatePlayer', playerId: person.id, patch: { name: event.target.value } })
                  }
                />
                <Box sx={{ mt: 1.5 }}>
                  <ColorField
                    label="Cor"
                    value={person.color}
                    onChange={(color) => dispatch({ type: 'draft/updatePlayer', playerId: person.id, patch: { color } })}
                  />
                </Box>
                {index >= 2 ? (
                  <Button
                    sx={{ mt: 1.5 }}
                    color="warning"
                    onClick={() => dispatch({ type: 'draft/removePlayer', playerId: person.id })}
                  >
                    Remover jogador
                  </Button>
                ) : null}
              </Paper>
            ))}
          </Box>
        </Box>
      ) : null}

      {step === 1 ? (
        <Box>
          <Typography variant="h4" component="h2" sx={{ mb: 1, fontSize: { xs: '1.5rem', md: '2.125rem' } }}>
            Como são as peças
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Peças especiais ganham um anel dourado e uma estrela, para a dama, o rei ou qualquer outra que vocês inventarem.
          </Typography>
          <Box sx={{ display: 'grid', gap: 2 }}>
            {draft.players.map((person) => {
              const types = draft.pieceTypes.filter((type) => type.playerId === person.id);
              return (
                <Paper key={person.id} sx={{ p: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                    <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: person.color, border: '2px solid rgba(28,24,18,0.4)' }} />
                    <Typography variant="h6">{person.name}</Typography>
                  </Box>
                  <Box sx={{ display: 'grid', gap: 2 }}>
                    {types.map((type) => (
                      <TypeEditor
                        key={type.id}
                        type={type}
                        placed={draft.placements.filter((item) => item.typeId === type.id).length}
                        canRemove={canRemoveType(draft, type.id)}
                        onChange={(patch) => dispatch({ type: 'draft/updateType', typeId: type.id, patch })}
                        onRemove={() => dispatch({ type: 'draft/removeType', typeId: type.id })}
                      />
                    ))}
                  </Box>
                  <Button
                    sx={{ mt: 2 }}
                    variant="outlined"
                    startIcon={<Add />}
                    onClick={() => dispatch({ type: 'draft/addType', playerId: person.id })}
                  >
                    Adicionar peça
                  </Button>
                </Paper>
              );
            })}
          </Box>
          {canCustomizeBoard ? null : (
            <Typography color="warning.main" sx={{ mt: 2, fontWeight: 700 }}>
              Cada jogador precisa de pelo menos uma peça para ir ao tabuleiro.
            </Typography>
          )}
        </Box>
      ) : null}

      {step === 2 ? <BoardStep /> : null}

      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mt: 3 }}>
        <Button variant="text" disabled={step === 0} onClick={() => dispatch({ type: 'draft/setStep', step: step === 2 ? 1 : 0 })}>
          Voltar
        </Button>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {step < 2 ? (
            <Button
              variant="outlined"
              size="large"
              disabled={step === 1 && !canCustomizeBoard}
              onClick={() => dispatch({ type: 'draft/setStep', step: step === 0 ? 1 : 2 })}
            >
              Próximo
            </Button>
          ) : null}
          <Button
            variant="contained"
            size="large"
            data-testid="start-match"
            disabled={!canCustomizeBoard}
            onClick={() => {
              dispatch({ type: 'match/start' });
              navigate('/partida');
            }}
          >
            Começar partida
          </Button>
        </Box>
      </Box>
    </Box>
  );
}

function TypeEditor({
  type,
  placed,
  canRemove,
  onChange,
  onRemove,
}: {
  type: PieceDraft;
  placed: number;
  canRemove: boolean;
  onChange: (patch: Partial<Omit<PieceDraft, 'id' | 'playerId'>>) => void;
  onRemove: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'auto 1fr' }, gap: 2, p: 1.5, borderRadius: 2, bgcolor: 'action.hover' }}>
      <Box sx={{ display: 'grid', placeItems: 'center' }}>
        <PieceGlyph shape={type.shape} color={type.color} emoji={type.emoji || '⭐'} image={type.image} special={type.special} size={72} />
      </Box>
      <Box sx={{ display: 'grid', gap: 1.5 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }} role="listbox" aria-label="Forma da peça">
          {PIECE_SHAPES.filter((shape) => shape.id !== 'emoji').map((shape) => {
            const selected = type.shape === shape.id;
            return (
              <Tooltip key={shape.id} title={shape.label}>
                <Box
                  component="button"
                  type="button"
                  aria-label={shape.label}
                  aria-pressed={selected}
                  onClick={() => onChange({ shape: shape.id, name: shape.label, image: '' })}
                  sx={{
                    width: 48,
                    height: 48,
                    borderRadius: 2,
                    border: '2px solid',
                    borderColor: selected ? 'primary.main' : 'divider',
                    bgcolor: 'background.paper',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                    p: 0,
                  }}
                >
                  <PieceGlyph shape={shape.id} color={type.color} emoji={type.emoji || '⭐'} size={30} />
                </Box>
              </Tooltip>
            );
          })}
        </Box>
        <Typography variant="subtitle2">Personagem</Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }} role="listbox" aria-label="Personagem da peça">
          {PIECE_CHARACTERS.map((character) => {
            const selected = type.shape === 'emoji' && type.emoji === character.emoji;
            return (
              <Tooltip key={character.label} title={character.label}>
                <Box
                  component="button"
                  type="button"
                  aria-label={character.label}
                  aria-pressed={selected}
                  onClick={() => onChange({ shape: 'emoji', emoji: character.emoji, name: character.label, image: '' })}
                  sx={{
                    width: 48,
                    height: 48,
                    borderRadius: 2,
                    border: '2px solid',
                    borderColor: selected ? 'primary.main' : 'divider',
                    bgcolor: 'background.paper',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                    p: 0,
                    fontSize: 22,
                    lineHeight: 1,
                  }}
                >
                  {character.emoji}
                </Box>
              </Tooltip>
            );
          })}
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) return;
              void resizePieceImage(file).then((image) => {
                if (image) onChange({ shape: 'image', image, name: 'Personagem' });
              });
            }}
          />
          <Button
            variant={type.shape === 'image' ? 'contained' : 'outlined'}
            size="small"
            startIcon={<ImageOutlined />}
            onClick={() => fileRef.current?.click()}
          >
            Enviar imagem
          </Button>
          <Button
            variant="text"
            size="small"
            onClick={() => onChange({ shape: 'circle', name: 'Círculo', image: '', emoji: '' })}
          >
            Sem personagem
          </Button>
        </Box>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <ColorField label="Cor da peça" value={type.color} onChange={(color) => onChange({ color })} />
          <QuantityField label="Quantidade" value={type.count} min={1} max={64} onChange={(count) => onChange({ count })} />
        </Box>
        <Typography variant="body2" color="text.secondary">
          {placed} no tabuleiro · {Math.max(0, type.count - placed)} na reserva
        </Typography>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
          <FormControlLabel
            control={<Switch checked={type.special} onChange={(event) => onChange({ special: event.target.checked })} />}
            label="Peça especial"
          />
          <Button variant="text" color="error" disabled={!canRemove} onClick={onRemove}>
            Remover
          </Button>
        </Box>
      </Box>
    </Box>
  );
}

function BoardStep() {
  const { state, dispatch } = useGame();
  const { draft } = state;
  const pieces = previewPieces(draft);

  return (
    <Box>
      <Typography variant="h4" component="h2" sx={{ mb: 1, fontSize: { xs: '1.5rem', md: '2.125rem' } }}>
        Cores do tabuleiro
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Escolham o padrão, as cores e se as peças jogam nas casas ou nas interseções.
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '300px 1fr' }, gap: 2, alignItems: 'start' }}>
        <Paper sx={{ p: 2, display: 'grid', gap: 1.5 }}>
          <ToggleButtonGroup
            exclusive
            value={draft.board.pattern}
            onChange={(_, value: 'checker' | 'solid' | null) => {
              if (value) dispatch({ type: 'draft/setBoard', patch: { pattern: value } });
            }}
            aria-label="Padrão das casas"
          >
            <ToggleButton value="checker" sx={{ minHeight: 48, fontWeight: 800 }}>
              Casas alternadas
            </ToggleButton>
            <ToggleButton value="solid" sx={{ minHeight: 48, fontWeight: 800 }}>
              Cor única
            </ToggleButton>
          </ToggleButtonGroup>
          {draft.board.pattern === 'solid' ? (
            <ColorField label="Cor única" value={draft.board.solid} onChange={(solid) => dispatch({ type: 'draft/setBoard', patch: { solid } })} />
          ) : (
            <>
              <ColorField label="Casa clara" value={draft.board.light} onChange={(light) => dispatch({ type: 'draft/setBoard', patch: { light } })} />
              <ColorField label="Casa escura" value={draft.board.dark} onChange={(dark) => dispatch({ type: 'draft/setBoard', patch: { dark } })} />
            </>
          )}
          <FormControlLabel
            control={
              <Switch
                checked={draft.board.showCoords}
                onChange={(event) => dispatch({ type: 'draft/setBoard', patch: { showCoords: event.target.checked } })}
              />
            }
            label="Mostrar coordenadas"
          />
          <FormControlLabel
            control={
              <Switch
                checked={draft.board.intersections}
                onChange={(event) => dispatch({ type: 'draft/setBoard', patch: { intersections: event.target.checked } })}
              />
            }
            label="Jogar nas interseções"
          />
        </Paper>
        <Box>
          <BoardView
            rows={draft.rows}
            cols={draft.cols}
            board={draft.board}
            players={draft.players}
            pieceTypes={draft.pieceTypes}
            pieces={pieces}
            marks={previewMarks(draft)}
          />
        </Box>
      </Box>
    </Box>
  );
}

function resizePieceImage(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(null);
    reader.onload = () => {
      const source = new Image();
      source.onerror = () => resolve(null);
      source.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        const side = Math.max(1, Math.min(source.width, source.height));
        const sx = (source.width - side) / 2;
        const sy = (source.height - side) / 2;
        ctx.drawImage(source, sx, sy, side, side, 0, 0, 128, 128);
        resolve(canvas.toDataURL('image/png'));
      };
      source.src = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.readAsDataURL(file);
  });
}
