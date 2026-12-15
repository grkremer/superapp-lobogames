import { Box } from '@mui/material';

export const PIECE_SHAPES = [
  { id: 'circle', label: 'Círculo' },
  { id: 'square', label: 'Quadrado' },
  { id: 'diamond', label: 'Losango' },
  { id: 'triangle', label: 'Triângulo' },
  { id: 'star', label: 'Estrela' },
  { id: 'crown', label: 'Coroa' },
  { id: 'king', label: 'Rei' },
  { id: 'queen', label: 'Rainha' },
  { id: 'rook', label: 'Torre' },
  { id: 'bishop', label: 'Bispo' },
  { id: 'horse', label: 'Cavalo' },
  { id: 'pawn', label: 'Peão' },
  { id: 'shield', label: 'Escudo' },
  { id: 'emoji', label: 'Emoji' },
] as const;

export const PIECE_CHARACTERS = [
  { emoji: '🦸', label: 'Herói' },
  { emoji: '🦸‍♀️', label: 'Heroína' },
  { emoji: '🦹', label: 'Vilão' },
  { emoji: '🧙', label: 'Mago' },
  { emoji: '🧚', label: 'Fada' },
  { emoji: '👸', label: 'Princesa' },
  { emoji: '🤴', label: 'Príncipe' },
  { emoji: '👑', label: 'Rei' },
  { emoji: '💃', label: 'Rainha' },
  { emoji: '🧜', label: 'Sereia' },
  { emoji: '🥷', label: 'Ninja' },
  { emoji: '🧑‍🚀', label: 'Astronauta' },
  { emoji: '☠️', label: 'Pirata' },
  { emoji: '👻', label: 'Fantasma' },
  { emoji: '🤖', label: 'Robô' },
  { emoji: '👽', label: 'Alienígena' },
  { emoji: '🦕', label: 'Dinossauro' },
  { emoji: '🐉', label: 'Dragão' },
  { emoji: '🦄', label: 'Unicórnio' },
  { emoji: '🦁', label: 'Leão' },
  { emoji: '🐱', label: 'Gato' },
  { emoji: '🐶', label: 'Cachorro' },
  { emoji: '🐼', label: 'Panda' },
  { emoji: '🐸', label: 'Sapo' },
] as const;

export type PieceShape = (typeof PIECE_SHAPES)[number]['id'] | 'image';

export interface PieceGlyphProps {
  shape: PieceShape;
  color: string;
  emoji?: string;
  image?: string;
  special?: boolean;
  size?: number;
}

const STAR_POINTS = [
  [50, 6],
  [61, 36],
  [93, 36],
  [67, 56],
  [77, 88],
  [50, 68],
  [23, 88],
  [33, 56],
  [7, 36],
  [39, 36],
]
  .map(([x, y]) => `${x},${y}`)
  .join(' ');

function inkOn(color: string): string {
  const hex = color.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return '#1C2430';
  const r = Number.parseInt(hex.slice(0, 2), 16);
  const g = Number.parseInt(hex.slice(2, 4), 16);
  const b = Number.parseInt(hex.slice(4, 6), 16);
  const y = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return y > 0.64 ? '#1C2430' : '#FFFFFF';
}

function Badge({ size }: { size: number }) {
  const badge = Math.max(14, Math.round(size * 0.34));
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        top: -2,
        right: -2,
        width: badge,
        height: badge,
        borderRadius: '50%',
        bgcolor: '#E0B12A',
        color: '#2A2108',
        fontSize: Math.max(9, Math.round(size * 0.22)),
        fontWeight: 800,
        display: 'grid',
        placeItems: 'center',
        border: '2px solid #FFFCF7',
        lineHeight: 1,
        zIndex: 1,
      }}
    >
      ★
    </Box>
  );
}

const CHESS_SHAPES: ReadonlySet<PieceShape> = new Set(['king', 'queen', 'rook', 'bishop', 'horse', 'pawn']);

function chessFillProps(color: string, stroke: string) {
  return {
    fill: color,
    stroke,
    strokeWidth: 2.4,
    strokeLinejoin: 'round' as const,
    strokeLinecap: 'round' as const,
  };
}

function ChessGlyph({ shape, color, stroke }: { shape: PieceShape; color: string; stroke: string }) {
  const fill = chessFillProps(color, stroke);
  if (shape === 'king') {
    return (
      <g>
        <path d="M28 2h8v8h8v8h-8v8h-8v-8h-8V10h8z" {...fill} />
        <path d="M20 28c0-5 5.5-9 12-9s12 4 12 9v3H20z" {...fill} />
        <path d="M24 30h16l-2.5 13H26.5z" {...fill} />
        <rect x="18" y="42" width="28" height="5" rx="2.5" {...fill} />
        <path d="M16 49h32l2.5 4H13.5z" {...fill} />
        <rect x="12" y="52" width="40" height="8" rx="2" {...fill} />
      </g>
    );
  }
  if (shape === 'queen') {
    return (
      <g>
        <circle cx="12" cy="13" r="3.1" {...fill} />
        <circle cx="22" cy="8" r="3.1" {...fill} />
        <circle cx="32" cy="5" r="3.4" {...fill} />
        <circle cx="42" cy="8" r="3.1" {...fill} />
        <circle cx="52" cy="13" r="3.1" {...fill} />
        <path d="M12 13 19 27h26l7-14-11 8-9-14-9 14z" {...fill} />
        <path d="M23 27h18l-2 14H25z" {...fill} />
        <rect x="17" y="40" width="30" height="5" rx="2" {...fill} />
        <path d="M15 47h34l3 5H12z" {...fill} />
        <rect x="11" y="51" width="42" height="9" rx="2" {...fill} />
      </g>
    );
  }
  if (shape === 'rook') {
    return (
      <g>
        <path d="M13 6h9v9h5V6h10v9h5V6h9v16H13z" {...fill} />
        <rect x="17" y="20" width="30" height="6" rx="1" {...fill} />
        <path d="M20 26h24l2.5 18H17.5z" {...fill} />
        <path d="M14 46h36l3 5H11z" {...fill} />
        <rect x="10" y="50" width="44" height="9" rx="2" {...fill} />
      </g>
    );
  }
  if (shape === 'bishop') {
    return (
      <g>
        <circle cx="32" cy="8" r="3.4" {...fill} />
        <path
          fillRule="evenodd"
          d="M32 10c11 7 13 20 0 28C19 30 21 17 32 10Zm-2.2 10.5 8 11-3.2 2.2-8-11z"
          {...fill}
        />
        <rect x="18" y="37" width="28" height="5" rx="2" {...fill} />
        <path d="M22 42h20l-1.5 6H23.5z" {...fill} />
        <path d="M15 49h34l3 5H12z" {...fill} />
        <rect x="11" y="53" width="42" height="7" rx="2" {...fill} />
      </g>
    );
  }
  if (shape === 'horse') {
    return (
      <g>
        <path
          d="M16 56c1-14 6-20 12-24l-3-7 2-3 8-11c5-.4 10 2.2 13 7.2l7-2.4c3 2.4 3.4 7.2.4 10.2l-5 3 1.6 6c8 2.6 11 10 11 21H16z"
          {...fill}
        />
        <circle cx="41" cy="22" r="2.1" fill={stroke} />
      </g>
    );
  }
  return (
    <g>
      <circle cx="32" cy="16" r="9" {...fill} />
      <path d="M24 27c3-3 13-3 16 0l5 23H19z" {...fill} />
      <path d="M16 50h32l3 4H13z" {...fill} />
      <rect x="12" y="53" width="40" height="7" rx="2" {...fill} />
    </g>
  );
}

function InnerGlyph({ shape, ink }: { shape: PieceShape; ink: string }) {
  if (shape === 'crown') {
    return (
      <svg viewBox="0 0 64 64" width="68%" height="68%" aria-hidden>
        <path d="M10 44 L16 24 L32 36 L48 24 L54 44 Z" fill={ink} />
        <rect x="12" y="44" width="40" height="8" rx="2" fill={ink} />
        <circle cx="16" cy="22" r="3.2" fill={ink} />
        <circle cx="32" cy="34" r="3.2" fill={ink} />
        <circle cx="48" cy="22" r="3.2" fill={ink} />
      </svg>
    );
  }
  if (shape === 'shield') {
    return (
      <svg viewBox="0 0 64 64" width="68%" height="68%" aria-hidden>
        <path d="M32 8 L52 16 V32 C52 44 32 56 32 56 C32 56 12 44 12 32 V16 Z" fill={ink} />
      </svg>
    );
  }
  return null;
}

export function PieceGlyph({
  shape,
  color,
  emoji = '⭐',
  image,
  special = false,
  size = 44,
}: PieceGlyphProps) {
  const ink = inkOn(color);
  const stroke = special ? '#E0B12A' : 'rgba(28, 24, 18, 0.72)';

  if (shape === 'star' || shape === 'triangle') {
    return (
      <Box sx={{ position: 'relative', width: size, height: size, flex: '0 0 auto' }}>
        <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
          <polygon
            points={shape === 'star' ? STAR_POINTS : '50,8 94,90 6,90'}
            fill={color}
            stroke={stroke}
            strokeWidth={special ? 7 : 5}
            strokeLinejoin="round"
          />
        </svg>
        {special ? <Badge size={size} /> : null}
      </Box>
    );
  }

  if (CHESS_SHAPES.has(shape)) {
    return (
      <Box sx={{ position: 'relative', width: size, height: size, flex: '0 0 auto' }}>
        <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
          <ChessGlyph shape={shape} color={color} stroke={stroke} />
        </svg>
        {special ? <Badge size={size} /> : null}
      </Box>
    );
  }

  const rounded =
    shape === 'square' ? '18%' : shape === 'diamond' ? '14%' : '50%';

  return (
    <Box sx={{ position: 'relative', width: size, height: size, flex: '0 0 auto' }}>
      <Box
        sx={{
          width: '100%',
          height: '100%',
          borderRadius: rounded,
          bgcolor: color,
          border: `${special ? 3 : 2}px solid ${stroke}`,
          boxShadow: '0 2px 4px rgba(28, 24, 18, 0.25)',
          transform: shape === 'diamond' ? 'rotate(45deg) scale(0.86)' : undefined,
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <Box
          sx={{
            transform: shape === 'diamond' ? 'rotate(-45deg)' : undefined,
            display: 'grid',
            placeItems: 'center',
            width: '100%',
            height: '100%',
            color: ink,
            fontSize: Math.round(size * 0.46),
            fontWeight: 800,
            lineHeight: 1,
          }}
        >
          {shape === 'image' && image ? (
            <Box
              component="img"
              src={image}
              alt=""
              draggable={false}
              sx={{
                width: '78%',
                height: '78%',
                borderRadius: '50%',
                objectFit: 'cover',
                pointerEvents: 'none',
              }}
            />
          ) : shape === 'emoji' ? (
            emoji || '⭐'
          ) : (
            <InnerGlyph shape={shape} ink={ink} />
          )}
        </Box>
      </Box>
      {special ? <Badge size={size} /> : null}
    </Box>
  );
}
