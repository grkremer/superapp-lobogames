import Block from '@mui/icons-material/Block';
import Grade from '@mui/icons-material/Grade';
import HighlightOff from '@mui/icons-material/HighlightOff';
import Palette from '@mui/icons-material/Palette';
import Redo from '@mui/icons-material/Redo';
import RestartAlt from '@mui/icons-material/RestartAlt';
import Undo from '@mui/icons-material/Undo';
import {
  Box,
  Button,
  Collapse,
  ColorField,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Menu,
  MenuItem,
  Paper,
  PieceGlyph,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from 'ui-components';
import { useState, type MouseEvent, type ReactNode } from 'react';
import { cellName } from '../domain/labels.ts';
import { canMovePiece, canRemovePlayer, playingPlayers } from '../domain/match.ts';
import type { CellMark, Piece } from '../domain/types.ts';
import { useGame } from '../state/useGame.ts';
import { BoardView } from './BoardView.tsx';
import { PlayerDock } from './PlayerDock.tsx';
import { useBoardDrag, type DropTarget } from './useBoardDrag.ts';

type MarkTool = 'blocked' | 'marked';

export function PlayScreen() {
  const { state, dispatch } = useGame();
  const match = state.match;
  const [markTool, setMarkTool] = useState<MarkTool | null>(null);
  const [colorsOpen, setColorsOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [menu, setMenu] = useState<{ anchor: HTMLElement; pieceId: string } | null>(null);
  const drag = useBoardDrag((pieceId, target) => {
    const current = state.match;
    if (!current) return;
    const piece = current.present.pieces.find((item) => item.id === pieceId);
    if (!piece) return;
    if (target.kind === 'captured') {
      dispatch({ type: 'match/capture', pieceId, byPlayerId: target.playerId });
      return;
    }
    dropPiece(dispatch, pieceId, target);
  });

  if (!match) return null;
  const players = playingPlayers(match.players);
  const selected = match.present.pieces.find((piece) => piece.id === match.selectedId) ?? null;
  const left = players.filter((_, index) => index % 2 === 0);
  const right = players.filter((_, index) => index % 2 === 1);
  const extras = match.players.filter((player) => !player.plays);
  const onRemovePlayer = (playerId: string) => {
    if (!canRemovePlayer(match, playerId)) return;
    dispatch({ type: 'match/removePlayer', playerId });
  };

  const onCell = (row: number, col: number) => {
    if (markTool) {
      const current = match.present.marks[`${row},${col}`] ?? 'none';
      const next: CellMark = current === markTool ? 'none' : markTool;
      dispatch({ type: 'match/mark', row, col, mark: next });
      return;
    }
    if (!selected || !canMovePiece(match, selected)) return;
    dispatch({ type: 'match/move', pieceId: selected.id, row, col });
  };

  const onPiece = (pieceId: string) => {
    const piece = match.present.pieces.find((item) => item.id === pieceId);
    if (!piece) return;
    if (markTool && piece.zone.kind === 'board') {
      onCell(piece.zone.row, piece.zone.col);
      return;
    }
    dispatch({ type: 'match/select', pieceId: match.selectedId === pieceId ? null : pieceId });
  };

  const onPointerDownPiece = (event: Parameters<typeof drag.onPointerDown>[0], pieceId: string) => {
    const piece = match.present.pieces.find((item) => item.id === pieceId);
    if (!piece || !canMovePiece(match, piece)) return;
    drag.onPointerDown(event, pieceId);
  };

  const dockProps = {
    pieces: match.present.pieces,
    pieceTypes: match.pieceTypes,
    selectedId: match.selectedId,
    dimmedId: drag.ghost?.pieceId ?? null,
    drop: drag.ghost?.over ?? null,
    canMove: (piece: Piece) => canMovePiece(match, piece),
    onPiece,
    onPointerDownPiece,
    onReserve: () => {
      if (!selected) return;
      dispatch({ type: 'match/reserve', pieceId: selected.id });
    },
    consumeClick: drag.consumeClick,
    actions: (
      <PieceActions
        piece={selected}
        started={match.started}
        onCapture={() => {
          if (!selected) return;
          dispatch({ type: 'match/capture', pieceId: selected.id });
        }}
        onPromote={(event) => openPromote(match.pieceTypes, selected, event, dispatch, setMenu)}
        onDemote={() => {
          if (!selected) return;
          dispatch({ type: 'match/demote', pieceId: selected.id });
        }}
        onFlip={() => {
          if (!selected) return;
          dispatch({ type: 'match/flip', pieceId: selected.id });
        }}
        onReserve={() => {
          if (!selected) return;
          dispatch({ type: 'match/reserve', pieceId: selected.id });
        }}
        pieceTypes={match.pieceTypes}
        players={match.players}
      />
    ),
  };

  return (
    <Box data-testid="play-screen" sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: { xs: 0.75, md: 1 } }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, flexShrink: 0, minWidth: 0 }}>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', minWidth: 0, flexWrap: 'wrap' }}>
          <Box sx={{ minWidth: 0, mr: 'auto' }}>
            <Typography variant="h6" component="h2" sx={{ lineHeight: 1.15, whiteSpace: 'nowrap' }}>
              {match.title}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
              {match.board.intersections ? `${match.rows - 1}×${match.cols - 1}` : `${match.rows}×${match.cols}`}
              {match.board.intersections ? ' · interseções' : ''}
            </Typography>
          </Box>
          {match.started ? (
            <Button
              variant="contained"
              color="warning"
              size="small"
              data-testid="end-play"
              sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
              onClick={() => dispatch({ type: 'match/end' })}
            >
              Encerrar
            </Button>
          ) : (
            <Button variant="contained" size="small" data-testid="begin-play" sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} onClick={() => dispatch({ type: 'match/begin' })}>
              Começar
            </Button>
          )}
        </Box>
        <Box sx={{ display: 'flex', gap: 1, minWidth: 0, overflowX: 'auto', py: 0.25 }}>
          <MarkButton active={markTool === 'blocked'} icon={<Block />} label="Bloquear" onClick={() => toggleMark(setMarkTool, 'blocked')} />
          <MarkButton active={markTool === 'marked'} icon={<Grade />} label="Destacar" onClick={() => toggleMark(setMarkTool, 'marked')} />
          <MarkButton
            icon={<HighlightOff />}
            label="Limpar marcas"
            disabled={Object.keys(match.present.marks).length === 0}
            onClick={() => dispatch({ type: 'match/clearMarks' })}
          />
          <Button
            variant={colorsOpen ? 'contained' : 'outlined'}
            size="small"
            startIcon={<Palette />}
            sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
            onClick={() => setColorsOpen((open) => !open)}
          >
            Cores
          </Button>
          <Button aria-label="Desfazer" size="small" startIcon={<Undo />} disabled={match.past.length === 0} sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} onClick={() => dispatch({ type: 'match/undo' })}>
            Desfazer
          </Button>
          <Button aria-label="Refazer" size="small" startIcon={<Redo />} disabled={match.future.length === 0} sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} onClick={() => dispatch({ type: 'match/redo' })}>
            Refazer
          </Button>
          <Button size="small" startIcon={<RestartAlt />} color="warning" sx={{ flexShrink: 0, whiteSpace: 'nowrap' }} onClick={() => setConfirm(true)}>
            Reiniciar
          </Button>
        </Box>
      </Box>

      <Collapse in={colorsOpen} sx={{ flexShrink: 0 }}>
        <Paper sx={{ p: 1.5, display: 'grid', gap: 1.5 }}>
          <ToggleButtonGroup
            exclusive
            value={match.board.pattern}
            onChange={(_, value: 'checker' | 'solid' | null) => {
              if (value) dispatch({ type: 'match/board', patch: { pattern: value } });
            }}
            aria-label="Padrão das casas"
          >
            <ToggleButton value="checker">Casas alternadas</ToggleButton>
            <ToggleButton value="solid">Cor única</ToggleButton>
          </ToggleButtonGroup>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            {match.board.pattern === 'solid' ? (
              <ColorField label="Cor única" value={match.board.solid} onChange={(solid) => dispatch({ type: 'match/board', patch: { solid } })} />
            ) : (
              <>
                <ColorField label="Casa clara" value={match.board.light} onChange={(light) => dispatch({ type: 'match/board', patch: { light } })} />
                <ColorField label="Casa escura" value={match.board.dark} onChange={(dark) => dispatch({ type: 'match/board', patch: { dark } })} />
              </>
            )}
          </Box>
          <FormControlLabel
            control={
              <Switch
                checked={match.board.showCoords}
                onChange={(event) => dispatch({ type: 'match/board', patch: { showCoords: event.target.checked } })}
              />
            }
            label="Mostrar coordenadas"
          />
          <FormControlLabel
            control={
              <Switch
                checked={match.board.intersections}
                onChange={(event) => dispatch({ type: 'match/board', patch: { intersections: event.target.checked } })}
              />
            }
            label="Jogar nas interseções"
          />
        </Paper>
      </Collapse>

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 2fr) minmax(0, 1fr)' },
          gridTemplateRows: { xs: 'minmax(0, 1fr) minmax(132px, 34%)', md: 'minmax(0, 1fr)' },
          gap: { xs: 1, md: 1.5 },
          alignItems: 'stretch',
          overflow: 'hidden',
        }}
      >
        <Box
          sx={{
            display: { xs: 'none', md: 'grid' },
            alignContent: 'start',
            alignSelf: 'stretch',
            gap: 1.5,
            minWidth: 0,
            maxWidth: '100%',
            minHeight: 0,
            overflowX: 'hidden',
            overflowY: 'auto',
          }}
        >
          {left.map((player, index) => (
            <PlayerDock
              key={`left-${player.id}`}
              player={player}
              fill
              defaultOpen={index === 0}
              onRemove={canRemovePlayer(match, player.id) ? () => onRemovePlayer(player.id) : undefined}
              {...dockProps}
            />
          ))}
        </Box>
        <Box sx={{ minWidth: 0, minHeight: 0, maxWidth: '100%', width: '100%', height: '100%', overflow: 'hidden', display: 'flex' }}>
          <BoardView
            fill
            rows={match.rows}
            cols={match.cols}
            board={match.board}
            players={match.players}
            pieceTypes={match.pieceTypes}
            pieces={match.present.pieces}
            marks={match.present.marks}
            selectedId={match.selectedId}
            highlight={drag.ghost?.over?.kind === 'cell' ? { row: drag.ghost.over.row, col: drag.ghost.over.col } : null}
            dimmedId={drag.ghost?.pieceId}
            onCell={onCell}
            onPiece={onPiece}
            onPointerDownPiece={onPointerDownPiece}
            consumeClick={drag.consumeClick}
          />
        </Box>
        <Box
          sx={{
            display: { xs: 'none', md: 'grid' },
            alignContent: 'start',
            alignSelf: 'stretch',
            gap: 1.5,
            minWidth: 0,
            maxWidth: '100%',
            minHeight: 0,
            overflowX: 'hidden',
            overflowY: 'auto',
          }}
        >
          {right.map((player, index) => (
            <PlayerDock
              key={`right-${player.id}`}
              player={player}
              fill
              defaultOpen={index === 0}
              onRemove={canRemovePlayer(match, player.id) ? () => onRemovePlayer(player.id) : undefined}
              {...dockProps}
            />
          ))}
        </Box>
        <Box
          sx={{
            display: { xs: 'flex', md: 'none' },
            flexDirection: 'column',
            gap: 1,
            gridColumn: '1 / -1',
            minHeight: 0,
            minWidth: 0,
            overflowX: 'hidden',
            overflowY: 'auto',
          }}
        >
          {dockProps.actions}
          {[...left, ...right].map((player) => (
            <PlayerDock
              key={`mobile-${player.id}`}
              player={player}
              compact
              defaultOpen={false}
              onRemove={canRemovePlayer(match, player.id) ? () => onRemovePlayer(player.id) : undefined}
              {...dockProps}
              actions={undefined}
            />
          ))}
        </Box>
      </Box>
      <Box sx={{ flexShrink: 0, display: { xs: 'none', md: 'flex' }, alignItems: 'center', minHeight: 36 }}>
        <Typography variant="body2" color="text.secondary" sx={{ width: '100%', textAlign: 'center' }}>
          {match.started
            ? 'Toquem numa peça e depois na casa de destino. Também dá para arrastar.'
            : 'Organizem o tabuleiro: movam as peças ou devolvam à reserva. Depois toquem em Começar.'}
        </Typography>
      </Box>

      {extras.length > 0 ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 1.5, flexShrink: 0 }}>
          {extras.map((player) => (
            <PlayerDock
              key={player.id}
              player={player}
              defaultOpen={false}
              onRemove={canRemovePlayer(match, player.id) ? () => onRemovePlayer(player.id) : undefined}
              {...dockProps}
              actions={undefined}
            />
          ))}
        </Box>
      ) : null}

      {drag.ghost ? <Ghost pieceId={drag.ghost.pieceId} x={drag.ghost.x} y={drag.ghost.y} pieces={match.present.pieces} pieceTypes={match.pieceTypes} /> : null}

      <Menu open={Boolean(menu)} anchorEl={menu?.anchor} onClose={() => setMenu(null)}>
        {menu
          ? match.pieceTypes
              .filter((type) => type.special && type.playerId === match.present.pieces.find((piece) => piece.id === menu.pieceId)?.ownerId)
              .map((type) => (
                <MenuItem
                  key={type.id}
                  onClick={() => {
                    dispatch({ type: 'match/promote', pieceId: menu.pieceId, typeId: type.id });
                    setMenu(null);
                  }}
                >
                  {type.name}
                </MenuItem>
              ))
          : null}
      </Menu>

      <Dialog open={confirm} onClose={() => setConfirm(false)}>
        <DialogTitle>Reiniciar a partida?</DialogTitle>
        <DialogContent>
          <Typography>O tabuleiro volta à posição inicial. As cores escolhidas agora continuam.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(false)}>Cancelar</Button>
          <Button
            variant="contained"
            onClick={() => {
              dispatch({ type: 'match/restart' });
              setConfirm(false);
            }}
          >
            Confirmar
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function toggleMark(setMarkTool: (value: MarkTool | null | ((current: MarkTool | null) => MarkTool | null)) => void, tool: MarkTool) {
  setMarkTool((current) => (current === tool ? null : tool));
}

function dropPiece(dispatch: (action: { type: 'match/move'; pieceId: string; row: number; col: number } | { type: 'match/reserve'; pieceId: string } | { type: 'match/capture'; pieceId: string; byPlayerId: string }) => void, pieceId: string, target: DropTarget) {
  if (target.kind === 'cell') dispatch({ type: 'match/move', pieceId, row: target.row, col: target.col });
  if (target.kind === 'reserve') dispatch({ type: 'match/reserve', pieceId });
  if (target.kind === 'captured') dispatch({ type: 'match/capture', pieceId, byPlayerId: target.playerId });
}

function openPromote(
  pieceTypes: { id: string; playerId: string; special: boolean; name: string }[],
  piece: Piece | null,
  event: MouseEvent<HTMLButtonElement>,
  dispatch: (action: { type: 'match/promote'; pieceId: string; typeId?: string }) => void,
  setMenu: (value: { anchor: HTMLElement; pieceId: string } | null) => void,
) {
  if (!piece) return;
  const specials = pieceTypes.filter((type) => type.playerId === piece.ownerId && type.special);
  if (specials.length <= 1) {
    dispatch({ type: 'match/promote', pieceId: piece.id, typeId: specials[0]?.id });
    return;
  }
  setMenu({ anchor: event.currentTarget, pieceId: piece.id });
}

function MarkButton({
  active = false,
  icon,
  label,
  onClick,
  disabled,
}: {
  active?: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      variant={active ? 'contained' : 'outlined'}
      size="small"
      startIcon={icon}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
    >
      {label}
    </Button>
  );
}

function PieceActions({
  piece,
  started,
  onCapture,
  onPromote,
  onDemote,
  onFlip,
  onReserve,
  pieceTypes,
  players,
}: {
  piece: Piece | null;
  started: boolean;
  onCapture: () => void;
  onPromote: (event: MouseEvent<HTMLButtonElement>) => void;
  onDemote: () => void;
  onFlip: () => void;
  onReserve: () => void;
  pieceTypes: { id: string; name: string; shape: import('ui-components').PieceShape; color: string; emoji: string; image?: string; special: boolean }[];
  players: { id: string; name: string; plays?: boolean }[];
}) {
  const type = piece ? pieceTypes.find((item) => item.id === piece.typeId) : undefined;
  const zone = piece?.zone;
  const where = !started
    ? 'As ações liberam depois de Começar'
    : !piece || !zone
      ? 'Toquem numa peça para liberar'
      : zone.kind === 'board'
        ? `na casa ${cellName(zone.row, zone.col)}`
        : zone.kind === 'reserve'
          ? 'na reserva'
          : `capturada por ${players.find((player) => player.id === zone.byPlayerId)?.name ?? 'um jogador'}`;
  const unlocked = Boolean(started && piece);
  const ownerPlays = Boolean(piece && players.find((player) => player.id === piece.ownerId)?.plays !== false);
  const canCapture = Boolean(unlocked && piece && ownerPlays && players.some((player) => player.plays !== false && player.id !== piece.ownerId));
  return (
    <Box data-testid="piece-actions" sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      <Typography variant="caption" color="text.secondary" sx={{ minHeight: 18, lineHeight: 1.2 }}>
        {unlocked ? `${type?.name ?? 'Peça'} · ${where}` : where}
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
        <Button variant="contained" size="small" disabled={!canCapture} onClick={onCapture} sx={{ flex: '1 1 46%', whiteSpace: 'nowrap' }}>
          Capturar
        </Button>
        <Button variant="outlined" size="small" disabled={!unlocked} onClick={onPromote} sx={{ flex: '1 1 46%' }}>
          Promover
        </Button>
        <Button variant="outlined" size="small" disabled={!unlocked} onClick={onDemote} sx={{ flex: '1 1 46%' }}>
          Despromover
        </Button>
        <Button variant="outlined" size="small" disabled={!unlocked} onClick={onFlip} sx={{ flex: '1 1 46%', whiteSpace: 'nowrap' }}>
          Virar cor
        </Button>
        <Button variant="outlined" size="small" disabled={!unlocked} onClick={onReserve} sx={{ flex: '1 1 100%', whiteSpace: 'nowrap' }}>
          À reserva
        </Button>
      </Box>
    </Box>
  );
}

function Ghost({
  pieceId,
  x,
  y,
  pieces,
  pieceTypes,
}: {
  pieceId: string;
  x: number;
  y: number;
  pieces: Piece[];
  pieceTypes: { id: string; shape: import('ui-components').PieceShape; color: string; emoji: string; image?: string; special: boolean }[];
}) {
  const piece = pieces.find((item) => item.id === pieceId);
  const type = pieceTypes.find((item) => item.id === piece?.typeId);
  if (!type) return null;
  return (
    <Box
      data-drag-ghost=""
      sx={{
        position: 'fixed',
        left: x,
        top: y,
        transform: 'translate(-50%, -50%)',
        pointerEvents: 'none',
        zIndex: 4000,
        cursor: 'grabbing',
        filter: 'drop-shadow(0 4px 8px rgba(28, 24, 18, 0.35))',
      }}
    >
      <PieceGlyph shape={type.shape} color={type.color} emoji={type.emoji} image={type.image} special={type.special} size={56} />
    </Box>
  );
}
