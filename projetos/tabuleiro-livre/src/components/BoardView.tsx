import { Box, Typography } from 'ui-components';
import { PieceGlyph } from 'ui-components';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { shade } from '../domain/color.ts';
import { cellName, fileLabel, markKey, rankLabel } from '../domain/labels.ts';
import { pieceSelectFilter } from './pieceSelect.ts';
import type { BoardStyle, Piece, PieceType, Player, StoredMark } from '../domain/types.ts';

interface BoardViewProps {
  rows: number;
  cols: number;
  board: BoardStyle;
  players: Player[];
  pieceTypes: PieceType[];
  pieces: Piece[];
  marks: Record<string, StoredMark>;
  selectedId?: string | null;
  highlight?: { row: number; col: number } | null;
  dimmedId?: string | null;
  fill?: boolean;
  onCell?: (row: number, col: number) => void;
  onPiece?: (pieceId: string) => void;
  onPointerDownPiece?: (event: ReactPointerEvent<HTMLButtonElement>, pieceId: string) => void;
  consumeClick?: () => boolean;
}

function squareColor(board: BoardStyle, row: number, col: number): string {
  if (board.pattern === 'solid') return board.solid;
  return (row + col) % 2 === 0 ? board.dark : board.light;
}

function pieceAt(pieces: Piece[], row: number, col: number): Piece | undefined {
  return pieces.find((piece) => piece.zone.kind === 'board' && piece.zone.row === row && piece.zone.col === col);
}

export function BoardView(props: BoardViewProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect;
      setBox({ width: next?.width ?? 0, height: next?.height ?? 0 });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const gutter = props.board.showCoords ? 28 : 0;
  const pad = 16;
  const cols = Math.max(props.cols, 1);
  const rows = Math.max(props.rows, 1);
  const innerW = Math.max(0, box.width - gutter - pad);
  const innerH = Math.max(0, box.height - gutter - pad);
  const fit = Math.floor(Math.min(innerW / cols, innerH / rows));
  const cell = Math.max(1, Number.isFinite(fit) && fit > 0 ? fit : 1);

  return (
    <Box
      ref={frame}
      data-testid="board"
      sx={{
        width: '100%',
        height: props.fill ? '100%' : 'auto',
        aspectRatio: props.fill ? undefined : '1 / 1',
        minHeight: props.fill ? 0 : undefined,
        minWidth: 0,
        maxWidth: '100%',
        maxHeight: props.fill ? '100%' : undefined,
        overflow: 'hidden',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      {props.board.intersections ? (
        <IntersectionBoard {...props} pitch={cell} />
      ) : (
        <SquareBoard {...props} cell={cell} />
      )}
    </Box>
  );
}

function labelFor(row: number, col: number, piece: Piece | undefined, type: PieceType | undefined, mark?: StoredMark) {
  const place = `Casa ${cellName(row, col)}`;
  const markText =
    mark === 'blocked' ? ', bloqueada' : mark === 'marked' ? ', destacada' : mark === 'goal1' ? ', destino 1' : mark === 'goal2' ? ', destino 2' : '';
  if (!piece || !type) return `${place}${markText}, vazia`;
  return `${place}${markText}, ${type.name}`;
}

function SquareBoard({
  rows,
  cols,
  board,
  players,
  pieceTypes,
  pieces,
  marks,
  selectedId,
  highlight,
  dimmedId,
  onCell,
  onPiece,
  onPointerDownPiece,
  consumeClick,
  cell,
}: BoardViewProps & { cell: number }) {
  const goal1 = players.find((player) => player.plays)?.color ?? '#1D4E89';
  const goal2 = players.filter((player) => player.plays)[1]?.color ?? '#C4462A';
  const pieceSize = Math.round(cell * 0.72);

  return (
    <Box
      role="grid"
      aria-label="Tabuleiro"
      sx={{
        display: 'grid',
        gridTemplateColumns: board.showCoords ? `28px repeat(${cols}, ${cell}px)` : `repeat(${cols}, ${cell}px)`,
        gridTemplateRows: board.showCoords ? `repeat(${rows}, ${cell}px) 28px` : `repeat(${rows}, ${cell}px)`,
        width: 'fit-content',
        maxWidth: '100%',
        maxHeight: '100%',
        mx: 'auto',
        flex: '0 0 auto',
        p: 1,
        borderRadius: 3,
        bgcolor: 'background.paper',
        boxShadow: '0 10px 28px rgba(40, 32, 20, 0.12)',
        touchAction: 'none',
        userSelect: 'none',
      }}
    >
      {Array.from({ length: rows }, (_, visual) => {
        const row = rows - 1 - visual;
        return (
          <Box key={row} sx={{ display: 'contents' }}>
            {board.showCoords ? <Coord>{rankLabel(row)}</Coord> : null}
            {Array.from({ length: cols }, (_, col) => {
              const piece = pieceAt(pieces, row, col);
              const type = piece ? pieceTypes.find((item) => item.id === piece.typeId) : undefined;
              const mark = marks[markKey(row, col)];
              const selected = piece?.id === selectedId;
              const paints = markPaint(mark, goal1, goal2);
              const solid = board.pattern === 'solid';
              const shadows = [
                solid ? `inset 0 0 0 2px ${shade(board.solid, -0.45)}` : null,
                typeof paints.boxShadow === 'string' ? paints.boxShadow : null,
                highlight?.row === row && highlight.col === col ? 'inset 0 0 0 3px #E0B12A' : null,
              ].filter(Boolean);
              return (
                <Box
                  component="button"
                  type="button"
                  role="gridcell"
                  key={col}
                  data-cell={`${row},${col}`}
                  data-dragging-source={dimmedId && piece?.id === dimmedId ? '' : undefined}
                  aria-label={labelFor(row, col, piece, type, mark)}
                  aria-pressed={selected || undefined}
                  onClick={() => {
                    if (consumeClick?.()) return;
                    if (piece) onPiece?.(piece.id);
                    else onCell?.(row, col);
                  }}
                  draggable={false}
                  onDragStart={(event) => event.preventDefault()}
                  onPointerDown={(event: ReactPointerEvent<HTMLButtonElement>) => {
                    if (piece) onPointerDownPiece?.(event, piece.id);
                  }}
                  sx={{
                    width: cell,
                    height: cell,
                    p: 0,
                    border: 0,
                    cursor: piece ? 'grab' : 'pointer',
                    touchAction: 'none',
                    userSelect: 'none',
                    WebkitUserDrag: 'none',
                    position: 'relative',
                    display: 'grid',
                    placeItems: 'center',
                    backgroundColor: squareColor(board, row, col),
                    ...paints,
                    boxShadow: shadows.length ? shadows.join(', ') : undefined,
                  }}
                >
                  {mark === 'blocked' && !piece ? <MarkGlyph symbol="✕" /> : null}
                  {mark === 'goal1' && !piece ? <MarkGlyph symbol="1" /> : null}
                  {mark === 'goal2' && !piece ? <MarkGlyph symbol="2" /> : null}
                  {piece && type ? (
                    <Box
                      sx={{
                        opacity: dimmedId === piece.id ? 0.35 : 1,
                        display: 'grid',
                        pointerEvents: 'none',
                        filter: pieceSelectFilter(selected),
                      }}
                    >
                      <PieceGlyph shape={type.shape} color={type.color} emoji={type.emoji} image={type.image} special={type.special} size={pieceSize} />
                    </Box>
                  ) : null}
                </Box>
              );
            })}
          </Box>
        );
      })}
      {board.showCoords ? (
        <>
          <Box />
          {Array.from({ length: cols }, (_, col) => (
            <Coord key={col}>{fileLabel(col)}</Coord>
          ))}
        </>
      ) : null}
    </Box>
  );
}

function IntersectionBoard({
  rows,
  cols,
  board,
  players,
  pieceTypes,
  pieces,
  marks,
  selectedId,
  highlight,
  dimmedId,
  onCell,
  onPiece,
  onPointerDownPiece,
  consumeClick,
  pitch,
}: BoardViewProps & { pitch: number }) {
  const pad = pitch / 2;
  const boardW = Math.max(pitch, (cols - 1) * pitch + pad * 2);
  const boardH = Math.max(pitch, (rows - 1) * pitch + pad * 2);
  const label = board.showCoords ? 22 : 0;
  const goal1 = players.find((player) => player.plays)?.color ?? '#1D4E89';
  const goal2 = players.filter((player) => player.plays)[1]?.color ?? '#C4462A';
  const line = shade(board.pattern === 'solid' ? board.solid : board.dark, -0.35);
  const point = (row: number, col: number) => ({
    x: pad + col * pitch,
    y: pad + (rows - 1 - row) * pitch,
  });

  return (
    <Box
      role="grid"
      aria-label="Tabuleiro nas interseções"
      sx={{
        position: 'relative',
        width: boardW + label,
        height: boardH + label,
        maxWidth: '100%',
        maxHeight: '100%',
        flex: '0 0 auto',
        mx: 'auto',
        borderRadius: 3,
        bgcolor: 'background.paper',
        boxShadow: '0 10px 28px rgba(40, 32, 20, 0.12)',
        touchAction: 'none',
        userSelect: 'none',
      }}
    >
      <Box sx={{ position: 'absolute', left: label, top: 0, width: boardW, height: boardH, borderRadius: 2, overflow: 'hidden' }}>
        {Array.from({ length: Math.max(0, rows - 1) }, (_, row) =>
          Array.from({ length: Math.max(0, cols - 1) }, (_, col) => (
            <Box
              key={`${row}-${col}`}
              sx={{
                position: 'absolute',
                left: pad + col * pitch,
                top: pad + (rows - 2 - row) * pitch,
                width: pitch,
                height: pitch,
                bgcolor: board.pattern === 'solid' ? board.solid : (row + col) % 2 === 0 ? board.dark : board.light,
              }}
            />
          )),
        )}
        <svg width={boardW} height={boardH} aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {Array.from({ length: rows }, (_, row) => {
            const y = point(row, 0).y;
            return <line key={`h-${row}`} x1={pad} y1={y} x2={pad + Math.max(0, cols - 1) * pitch} y2={y} stroke={line} strokeWidth={2} />;
          })}
          {Array.from({ length: cols }, (_, col) => {
            const x = point(0, col).x;
            return <line key={`v-${col}`} x1={x} y1={pad} x2={x} y2={pad + Math.max(0, rows - 1) * pitch} stroke={line} strokeWidth={2} />;
          })}
        </svg>
        {Array.from({ length: rows }, (_, visual) => {
          const row = rows - 1 - visual;
          return Array.from({ length: cols }, (_, col) => {
            const piece = pieceAt(pieces, row, col);
            const type = piece ? pieceTypes.find((item) => item.id === piece.typeId) : undefined;
            const mark = marks[markKey(row, col)];
            const spot = point(row, col);
            const selected = piece?.id === selectedId;
            const hot = highlight?.row === row && highlight.col === col;
            return (
              <Box
                component="button"
                type="button"
                role="gridcell"
                key={`${row}-${col}`}
                data-cell={`${row},${col}`}
                data-dragging-source={dimmedId && piece?.id === dimmedId ? '' : undefined}
                aria-label={labelFor(row, col, piece, type, mark)}
                aria-pressed={selected || undefined}
                onClick={() => {
                  if (consumeClick?.()) return;
                  if (piece) onPiece?.(piece.id);
                  else onCell?.(row, col);
                }}
                draggable={false}
                onDragStart={(event) => event.preventDefault()}
                onPointerDown={(event: ReactPointerEvent<HTMLButtonElement>) => {
                  if (piece) onPointerDownPiece?.(event, piece.id);
                }}
                sx={{
                  position: 'absolute',
                  left: spot.x - pitch * 0.4,
                  top: spot.y - pitch * 0.4,
                  width: pitch * 0.8,
                  height: pitch * 0.8,
                  p: 0,
                  borderRadius: '50%',
                  border: hot ? '3px solid #E0B12A' : '2px solid transparent',
                  background: 'transparent',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: piece ? 'grab' : 'pointer',
                  userSelect: 'none',
                  WebkitUserDrag: 'none',
                  touchAction: 'none',
                  zIndex: 2,
                }}
              >
                {mark ? <IntersectionMark mark={mark} goal1={goal1} goal2={goal2} /> : null}
                {piece && type ? (
                  <Box
                    sx={{
                      opacity: dimmedId === piece.id ? 0.35 : 1,
                      display: 'grid',
                      pointerEvents: 'none',
                      filter: pieceSelectFilter(selected),
                    }}
                  >
                    <PieceGlyph shape={type.shape} color={type.color} emoji={type.emoji} image={type.image} special={type.special} size={Math.round(pitch * 0.62)} />
                  </Box>
                ) : null}
              </Box>
            );
          });
        })}
      </Box>
      {board.showCoords
        ? Array.from({ length: cols }, (_, col) => (
            <Typography
              key={`file-${col}`}
              variant="caption"
              sx={{ position: 'absolute', left: label + point(0, col).x - 8, top: boardH + 2, width: 16, textAlign: 'center', fontWeight: 800 }}
            >
              {fileLabel(col)}
            </Typography>
          ))
        : null}
      {board.showCoords
        ? Array.from({ length: rows }, (_, visual) => {
            const row = rows - 1 - visual;
            return (
              <Typography
                key={`rank-${row}`}
                variant="caption"
                sx={{ position: 'absolute', left: 2, top: point(row, 0).y - 8, width: 18, textAlign: 'center', fontWeight: 800 }}
              >
                {rankLabel(row)}
              </Typography>
            );
          })
        : null}
    </Box>
  );
}

function markPaint(mark: StoredMark | undefined, goal1: string, goal2: string): CSSProperties {
  if (mark === 'blocked') {
    return {
      backgroundImage:
        'repeating-linear-gradient(45deg, transparent, transparent 5px, rgba(40, 32, 20, 0.28) 5px, rgba(40, 32, 20, 0.28) 8px)',
    };
  }
  if (mark === 'marked') return { boxShadow: 'inset 0 0 0 4px #E0B12A' };
  if (mark === 'goal1') return { boxShadow: `inset 0 0 0 4px ${goal1}` };
  if (mark === 'goal2') return { boxShadow: `inset 0 0 0 4px ${goal2}` };
  return {};
}

function MarkGlyph({ symbol }: { symbol: string }) {
  return (
    <Typography aria-hidden component="span" sx={{ fontWeight: 800, color: 'rgba(28,36,48,0.72)', fontSize: 18 }}>
      {symbol}
    </Typography>
  );
}

function IntersectionMark({ mark, goal1, goal2 }: { mark: StoredMark; goal1: string; goal2: string }) {
  const color = mark === 'goal1' ? goal1 : mark === 'goal2' ? goal2 : mark === 'marked' ? '#E0B12A' : 'rgba(28,36,48,0.7)';
  const symbol = mark === 'blocked' ? '✕' : mark === 'goal1' ? '1' : mark === 'goal2' ? '2' : '●';
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        width: 18,
        height: 18,
        borderRadius: '50%',
        border: `2px solid ${color}`,
        color,
        fontSize: 11,
        fontWeight: 800,
        display: 'grid',
        placeItems: 'center',
      }}
    >
      {symbol}
    </Box>
  );
}

function Coord({ children }: { children: string }) {
  return (
    <Typography variant="caption" component="span" sx={{ display: 'grid', placeItems: 'center', fontWeight: 800, color: 'text.secondary' }}>
      {children}
    </Typography>
  );
}
