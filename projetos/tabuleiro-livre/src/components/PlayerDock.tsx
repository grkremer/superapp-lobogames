import Close from '@mui/icons-material/Close';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { Box, Collapse, IconButton, Paper, Typography } from 'ui-components';
import { PieceGlyph } from 'ui-components';
import { useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { pieceSelectFilter } from './pieceSelect.ts';
import type { Piece, PieceType, Player } from '../domain/types.ts';
import type { DropTarget } from './useBoardDrag.ts';

interface PlayerDockProps {
  player: Player;
  pieces: Piece[];
  pieceTypes: PieceType[];
  selectedId: string | null;
  dimmedId?: string | null;
  drop: DropTarget | null;
  fill?: boolean;
  compact?: boolean;
  defaultOpen?: boolean;
  onPiece: (pieceId: string) => void;
  onPointerDownPiece: (event: ReactPointerEvent<HTMLButtonElement>, pieceId: string) => void;
  onReserve: () => void;
  consumeClick: () => boolean;
  canMove: (piece: Piece) => boolean;
  actions?: ReactNode;
  onRemove?: () => void;
}

export function PlayerDock({
  player,
  pieces,
  pieceTypes,
  selectedId,
  dimmedId,
  drop,
  fill = false,
  compact = false,
  defaultOpen = false,
  onPiece,
  onPointerDownPiece,
  onReserve,
  consumeClick,
  canMove,
  actions,
  onRemove,
}: PlayerDockProps) {
  const [open, setOpen] = useState(defaultOpen);
  const reserve = pieces.filter((piece) => piece.zone.kind === 'reserve' && piece.zone.playerId === player.id);
  const captured = pieces.filter((piece) => piece.zone.kind === 'captured' && piece.zone.byPlayerId === player.id);
  const reserveShown = reserve.filter((piece) => piece.id !== dimmedId);
  const reserveHot = drop?.kind === 'reserve' && drop.playerId === player.id;
  const capturedHot = drop?.kind === 'captured' && drop.playerId === player.id;
  const pileProps = {
    pieceTypes,
    selectedId,
    dimmedId,
    onPiece,
    onPointerDownPiece,
    consumeClick,
    canMove,
    fill,
  };

  return (
    <Paper
      data-drop-reserve={player.id}
      sx={{
        p: compact ? 1 : 1.25,
        height: 'auto',
        minWidth: 0,
        maxWidth: '100%',
        display: 'flex',
        flexDirection: 'column',
        border: '1px solid',
        borderColor: 'divider',
        outline: reserveHot ? '3px solid #E0B12A' : 'none',
        outlineOffset: 2,
        bgcolor: 'background.paper',
        boxShadow: '0 8px 20px rgba(40, 32, 20, 0.08)',
      }}
    >
      <Box
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-controls={`dock-body-${player.id}`}
        data-testid={`dock-toggle-${player.id}`}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setOpen((current) => !current);
          }
        }}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          cursor: 'pointer',
          userSelect: 'none',
          minHeight: 40,
        }}
      >
        <Box sx={{ width: 14, height: 14, borderRadius: '50%', bgcolor: player.color, flexShrink: 0, border: '2px solid rgba(28,24,18,0.35)' }} />
        <Typography variant="subtitle1" sx={{ flex: 1, minWidth: 0, fontWeight: 800 }}>
          {player.name}
        </Typography>
        {onRemove ? (
          <IconButton
            size="small"
            aria-label={`Remover ${player.name}`}
            onClick={(event) => {
              event.stopPropagation();
              onRemove();
            }}
          >
            <Close fontSize="small" />
          </IconButton>
        ) : null}
        <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
          {reserveShown.length} reserva · {captured.length} capt.
        </Typography>
        <ExpandMore
          aria-hidden
          sx={{
            flexShrink: 0,
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.32s cubic-bezier(0.4, 0, 0.2, 1)',
          }}
        />
      </Box>
      <Collapse in={open} timeout={{ enter: 320, exit: 260 }} easing={{ enter: 'cubic-bezier(0.4, 0, 0.2, 1)', exit: 'cubic-bezier(0.4, 0, 0.2, 1)' }}>
        <Box id={`dock-body-${player.id}`} sx={{ display: 'flex', flexDirection: 'column', pt: 1.25 }}>
          <DropZone title={`Reserva · ${reserveShown.length}`} hot={reserveHot} reserveFor={player.id} onActivate={onReserve} compact={compact}>
            <PiecePile pieces={reserveShown} empty="Nenhuma peça na reserva." {...pileProps} />
          </DropZone>
          {actions}
          <DropZone title={`Capturadas · ${captured.length}`} hot={capturedHot} capturedBy={player.id} compact spaced>
            <PiecePile pieces={captured} empty="Nenhuma peça capturada." {...pileProps} />
          </DropZone>
        </Box>
      </Collapse>
    </Paper>
  );
}

function DropZone({
  title,
  hot,
  capturedBy,
  reserveFor,
  onActivate,
  compact = false,
  spaced = false,
  children,
}: {
  title: string;
  hot: boolean;
  capturedBy?: string;
  reserveFor?: string;
  onActivate?: () => void;
  compact?: boolean;
  spaced?: boolean;
  children: ReactNode;
}) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: '0 0 auto', mt: spaced ? 1 : 0 }}>
      <Typography variant="body2" sx={{ fontWeight: 800, mb: 0.5, flexShrink: 0 }}>
        {title}
      </Typography>
      <Box
        data-drop-captured={capturedBy}
        data-drop-reserve={reserveFor}
        onClick={onActivate}
        sx={{
          minHeight: compact ? 72 : 120,
          maxHeight: compact ? 140 : 280,
          borderRadius: 2,
          p: 1,
          bgcolor: 'action.hover',
          outline: hot ? '3px solid #E0B12A' : 'none',
          overflow: 'auto',
          display: 'flex',
          flexDirection: 'column',
          cursor: onActivate ? 'pointer' : undefined,
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

function PiecePile({
  pieces,
  pieceTypes,
  selectedId,
  dimmedId,
  empty,
  fill,
  onPiece,
  onPointerDownPiece,
  consumeClick,
  canMove,
}: {
  pieces: Piece[];
  pieceTypes: PieceType[];
  selectedId: string | null;
  dimmedId?: string | null;
  empty: string;
  fill?: boolean;
  onPiece: (pieceId: string) => void;
  onPointerDownPiece: (event: ReactPointerEvent<HTMLButtonElement>, pieceId: string) => void;
  consumeClick: () => boolean;
  canMove: (piece: Piece) => boolean;
}) {
  if (pieces.length === 0) {
    return (
      <Box sx={{ flex: 1, display: 'grid', placeItems: 'center', minHeight: 40 }}>
        <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', px: 1 }}>
          {empty}
        </Typography>
      </Box>
    );
  }
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignContent: 'flex-start', flex: 1 }}>
      {pieces.map((piece) => {
        const type = pieceTypes.find((item) => item.id === piece.typeId);
        if (!type) return null;
        const selected = piece.id === selectedId;
        const movable = canMove(piece);
        return (
          <Box
            component="button"
            type="button"
            key={piece.id}
            aria-label={type.name}
            data-dragging-source={dimmedId === piece.id ? '' : undefined}
            aria-pressed={selected}
            onClick={(event) => {
              event.stopPropagation();
              if (consumeClick()) return;
              onPiece(piece.id);
            }}
            draggable={false}
            onDragStart={(event) => event.preventDefault()}
            onPointerDown={(event: ReactPointerEvent<HTMLButtonElement>) => onPointerDownPiece(event, piece.id)}
            sx={{
              width: fill ? 56 : 48,
              height: fill ? 56 : 48,
              p: 0,
              borderRadius: 2,
              border: '2px solid transparent',
              bgcolor: 'transparent',
              cursor: movable ? 'grab' : 'pointer',
              touchAction: 'none',
              userSelect: 'none',
              WebkitUserDrag: 'none',
              display: 'grid',
              placeItems: 'center',
              overflow: 'visible',
              opacity: dimmedId === piece.id ? 0.35 : movable ? 1 : 0.55,
            }}
          >
            <Box sx={{ display: 'grid', pointerEvents: 'none', filter: pieceSelectFilter(selected) }}>
              <PieceGlyph shape={type.shape} color={type.color} emoji={type.emoji} image={type.image} special={type.special} size={fill ? 42 : 34} />
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
