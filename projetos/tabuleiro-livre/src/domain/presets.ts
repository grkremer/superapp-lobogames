import type { PieceShape } from 'ui-components';
import { createDefaultDraft, defaultBoard, prune } from './draft.ts';
import { BLOCKER_ID, type BoardStyle, type DraftConfig, type PieceDraft, type Placement, type Player } from './types.ts';

export interface Preset {
  id: string;
  name: string;
  category: 'Rápidos' | 'Bloqueio' | 'Alinhamento' | 'Deslocamento' | 'Captura' | 'Território';
  blurb: string;
  build: () => DraftConfig;
}

function player(id: string, name: string, color: string): Player {
  return { id, name, color, plays: true };
}

function tipo(
  id: string,
  owner: Player,
  name: string,
  shape: PieceShape,
  color: string,
  count: number,
  role: string,
  special = false,
  emoji = '',
): PieceDraft {
  return { id, playerId: owner.id, name, shape, emoji, image: '', color, special, count, role };
}

function where(rows: number, cols: number, pred: (row: number, col: number) => boolean): { row: number; col: number }[] {
  const cells: { row: number; col: number }[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (pred(row, col)) cells.push({ row, col });
    }
  }
  return cells;
}

function stamp(typeId: string, cells: { row: number; col: number }[]): Placement[] {
  return cells.map((cell) => ({ typeId, row: cell.row, col: cell.col }));
}

function ranks(typeId: string, rows: number[], cols: number): Placement[] {
  return stamp(
    typeId,
    rows.flatMap((row) => Array.from({ length: cols }, (_, col) => ({ row, col }))),
  );
}

function camp(typeId: string, row0: number, col0: number, rowStep: number, colStep: number, size: number): Placement[] {
  const cells: { row: number; col: number }[] = [];
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size - row; col += 1) {
      cells.push({ row: row0 + row * rowStep, col: col0 + col * colStep });
    }
  }
  return stamp(typeId, cells);
}

function board(patch: Partial<BoardStyle> = {}): BoardStyle {
  return { ...defaultBoard(), ...patch };
}

function make(config: DraftConfig): DraftConfig {
  return prune(config);
}

const CHESS_BACK = ['torre', 'cavalo', 'bispo', 'rainha', 'rei', 'bispo', 'cavalo', 'torre'] as const;

function chessSet(owner: Player, prefix: string, color: string): PieceDraft[] {
  return [
    tipo(`${prefix}-peao`, owner, 'Peão', 'pawn', color, 8, 'peao'),
    tipo(`${prefix}-torre`, owner, 'Torre', 'rook', color, 2, 'torre'),
    tipo(`${prefix}-cavalo`, owner, 'Cavalo', 'horse', color, 2, 'cavalo'),
    tipo(`${prefix}-bispo`, owner, 'Bispo', 'bishop', color, 2, 'bispo'),
    tipo(`${prefix}-rainha`, owner, 'Rainha', 'queen', color, 1, 'rainha', true),
    tipo(`${prefix}-rei`, owner, 'Rei', 'king', color, 1, 'rei'),
  ];
}

function chessRank(prefix: string, row: number): Placement[] {
  return CHESS_BACK.map((role, col) => ({ typeId: `${prefix}-${role}`, row, col }));
}

function blocker(count: number): { player: Player; type: PieceDraft } {
  const owner: Player = { id: BLOCKER_ID, name: 'Bloqueios', color: '#6D645B', plays: false };
  return {
    player: owner,
    type: tipo('bloqueio-peca', owner, 'Bloqueio', 'square', '#6D645B', count, 'bloqueio'),
  };
}

const wood = board({ light: '#F8E7C4', dark: '#C4844A', solid: '#E7D3A8' });
const blue = board({ light: '#E7F2FA', dark: '#B7D4EA', solid: '#D7E8F6' });
const green = board();

export const PRESETS: Preset[] = [
  {
    id: 'vazio',
    name: 'Tabuleiro vazio',
    category: 'Rápidos',
    blurb: '8×8, dois jogadores e 12 peças na reserva de cada um.',
    build: () => ({ ...createDefaultDraft(), presetId: 'vazio' }),
  },
  {
    id: 'velha',
    name: 'Jogo da Velha',
    category: 'Rápidos',
    blurb: '3×3 de cor única. Cinco círculos e cinco xis na reserva.',
    build: () => {
      const a = player('p1', 'Círculos', '#1D4E89');
      const b = player('p2', 'Xis', '#C4462A');
      return make({
        rows: 3,
        cols: 3,
        players: [a, b],
        pieceTypes: [
          tipo('p1-peca', a, 'Círculo', 'emoji', '#1D4E89', 5, 'peca', false, '⭕'),
          tipo('p2-peca', b, 'Xis', 'emoji', '#C4462A', 5, 'peca', false, '✕'),
        ],
        placements: [],
        marks: [],
        board: board({ pattern: 'solid', solid: '#F4E2B8', showCoords: true }),
        presetId: 'velha',
        title: 'Jogo da Velha',
        hint: 'As peças estão na reserva. Coloquem uma por vez. O tabuleiro não avisa quando há três em linha.',
      });
    },
  },
  {
    id: 'damas',
    name: 'Damas',
    category: 'Rápidos',
    blurb: '8×8 com 12 peças de cada lado, nas casas escuras. A dama é uma promoção.',
    build: () => {
      const a = player('p1', 'Claros', '#8D5A32');
      const b = player('p2', 'Escuros', '#1F2933');
      return make({
        rows: 8,
        cols: 8,
        players: [a, b],
        pieceTypes: [
          tipo('p1-peca', a, 'Peça', 'circle', '#F4EFE4', 12, 'peca'),
          tipo('p1-dama', a, 'Dama', 'crown', '#F4EFE4', 0, 'dama', true),
          tipo('p2-peca', b, 'Peça', 'circle', '#1F2933', 12, 'peca'),
          tipo('p2-dama', b, 'Dama', 'crown', '#1F2933', 0, 'dama', true),
        ],
        placements: [
          ...stamp('p1-peca', where(8, 8, (row, col) => row <= 2 && (row + col) % 2 === 0)),
          ...stamp('p2-peca', where(8, 8, (row, col) => row >= 5 && (row + col) % 2 === 0)),
        ],
        marks: [],
        board: green,
        presetId: 'damas',
        title: 'Damas',
        hint: '12 peças em cada lado, nas casas escuras. Para virar dama, selecione a peça e toque em Promover.',
      });
    },
  },
  {
    id: 'xadrez',
    name: 'Xadrez',
    category: 'Rápidos',
    blurb: '8×8 com rei, rainha, torre, bispo, cavalo e peão na posição inicial.',
    build: () => {
      const a = player('p1', 'Brancas', '#8D5A32');
      const b = player('p2', 'Pretas', '#1F2933');
      const light = '#F4EFE4';
      const dark = '#1F2933';
      return make({
        rows: 8,
        cols: 8,
        players: [a, b],
        pieceTypes: [...chessSet(a, 'p1', light), ...chessSet(b, 'p2', dark)],
        placements: [
          ...chessRank('p1', 0),
          ...ranks('p1-peao', [1], 8),
          ...ranks('p2-peao', [6], 8),
          ...chessRank('p2', 7),
        ],
        marks: [],
        board: wood,
        presetId: 'xadrez',
        title: 'Xadrez',
        hint: 'Peças na posição inicial. Captura, xeque e o avanço do peão ficam com vocês. Para promover, selecione o peão e toque em Promover.',
      });
    },
  },
  {
    id: 'ligue4',
    name: 'Ligue 4',
    category: 'Rápidos',
    blurb: '6 linhas por 7 colunas. 21 discos de cada cor na reserva.',
    build: () => {
      const a = player('p1', 'Amarelos', '#A56B12');
      const b = player('p2', 'Vermelhos', '#C4462A');
      return make({
        rows: 6,
        cols: 7,
        players: [a, b],
        pieceTypes: [
          tipo('p1-peca', a, 'Disco', 'circle', '#F2C14E', 21, 'disco'),
          tipo('p2-peca', b, 'Disco', 'circle', '#E23D3D', 21, 'disco'),
        ],
        placements: [],
        marks: [],
        board: blue,
        presetId: 'ligue4',
        title: 'Ligue 4',
        hint: 'Tabuleiro 6×7. A gravidade não é automática: se quiserem jogar assim, coloquem os discos a partir da base.',
      });
    },
  },
  {
    id: 'othello',
    name: 'Othello',
    category: 'Rápidos',
    blurb: '8×8 com as quatro peças centrais e 30 discos na reserva de cada cor.',
    build: () => {
      const a = player('p1', 'Brancas', '#8A8178');
      const b = player('p2', 'Pretas', '#1B1B1B');
      return make({
        rows: 8,
        cols: 8,
        players: [a, b],
        pieceTypes: [
          tipo('p1-disco', a, 'Disco', 'circle', '#F7F7F4', 32, 'disco'),
          tipo('p2-disco', b, 'Disco', 'circle', '#1B1B1B', 32, 'disco'),
        ],
        placements: [
          { typeId: 'p1-disco', row: 3, col: 3 },
          { typeId: 'p1-disco', row: 4, col: 4 },
          { typeId: 'p2-disco', row: 3, col: 4 },
          { typeId: 'p2-disco', row: 4, col: 3 },
        ],
        marks: [],
        board: green,
        presetId: 'othello',
        title: 'Othello',
        hint: 'Coloquem um disco e usem Virar cor nas peças conquistadas.',
      });
    },
  },
  {
    id: 'rastros',
    name: 'Rastros',
    category: 'Bloqueio',
    blurb: 'Uma peça em d4. Destinos em a1 e h8. Bloqueiem a casa de onde ela sair.',
    build: () => {
      const a = player('p1', 'Jogador 1', '#1D4E89');
      const b = player('p2', 'Jogador 2', '#C4462A');
      return make({
        rows: 8,
        cols: 8,
        players: [a, b],
        pieceTypes: [tipo('p1-jogo', a, 'Peça do jogo', 'circle', '#E0A106', 1, 'jogo')],
        placements: [{ typeId: 'p1-jogo', row: 3, col: 3 }],
        marks: [
          { row: 7, col: 7, mark: 'goal1' },
          { row: 0, col: 0, mark: 'goal2' },
        ],
        board: board({ light: '#F7F1E4', dark: '#E4D3B0' }),
        presetId: 'rastros',
        title: 'Rastros',
        hint: 'Os dois movem a peça de ouro. Depois de cada movimento, bloqueiem a casa de origem. Destino do jogador 1: h8. Destino do jogador 2: a1.',
      });
    },
  },
  {
    id: 'amazonas',
    name: 'Amazonas',
    category: 'Bloqueio',
    blurb: 'Quatro amazonas de cada lado e uma reserva de bloqueios.',
    build: () => {
      const a = player('p1', 'Claros', '#1D4E89');
      const b = player('p2', 'Escuros', '#C4462A');
      const extra = blocker(40);
      const whites: Placement[] = [
        [5, 0],
        [7, 2],
        [7, 5],
        [5, 7],
      ].map(([row, col]) => ({ typeId: 'p1-amazona', row: row ?? 0, col: col ?? 0 }));
      const blacks: Placement[] = [
        [2, 0],
        [0, 2],
        [0, 5],
        [2, 7],
      ].map(([row, col]) => ({ typeId: 'p2-amazona', row: row ?? 0, col: col ?? 0 }));
      return make({
        rows: 8,
        cols: 8,
        players: [a, b, extra.player],
        pieceTypes: [
          tipo('p1-amazona', a, 'Amazona', 'shield', '#1D4E89', 4, 'amazona'),
          tipo('p2-amazona', b, 'Amazona', 'shield', '#C4462A', 4, 'amazona'),
          extra.type,
        ],
        placements: [...whites, ...blacks],
        marks: [],
        board: board({ light: '#F7F1E4', dark: '#D9CBB2' }),
        presetId: 'amazonas',
        title: 'Amazonas',
        hint: 'Arraste uma amazona e, em seguida, um bloqueio para a casa que quiserem fechar.',
      });
    },
  },
  {
    id: 'konane',
    name: 'Konane',
    category: 'Bloqueio',
    blurb: 'Tabuleiro cheio, 32 peças de cada cor, alternadas.',
    build: () => {
      const a = player('p1', 'Claros', '#8D5A32');
      const b = player('p2', 'Escuros', '#1F2933');
      return make({
        rows: 8,
        cols: 8,
        players: [a, b],
        pieceTypes: [
          tipo('p1-peca', a, 'Pedra', 'circle', '#F4EFE4', 32, 'pedra'),
          tipo('p2-peca', b, 'Pedra', 'circle', '#243042', 32, 'pedra'),
        ],
        placements: [
          ...stamp('p1-peca', where(8, 8, (row, col) => (row + col) % 2 === 0)),
          ...stamp('p2-peca', where(8, 8, (row, col) => (row + col) % 2 === 1)),
        ],
        marks: [],
        board: green,
        presetId: 'konane',
        title: 'Konane',
        hint: 'Os saltos vocês fazem movendo a peça e retirando a que foi pulada.',
      });
    },
  },
  {
    id: 'gomoku',
    name: 'Gomoku / Quina',
    category: 'Alinhamento',
    blurb: 'Peças na reserva para alinhar nas casas do 8×8.',
    build: () => gomoku(false),
  },
  {
    id: 'gomoku-inter',
    name: 'Gomoku nas interseções',
    category: 'Alinhamento',
    blurb: 'O mesmo conjunto, com as peças nos cruzamentos da grade.',
    build: () => gomoku(true),
  },
  {
    id: 'pah-tum',
    name: 'Pah Tum',
    category: 'Alinhamento',
    blurb: 'Peças na reserva e alguns bloqueios para inutilizar casas.',
    build: () => {
      const a = player('p1', 'Claros', '#1D4E89');
      const b = player('p2', 'Escuros', '#C4462A');
      const extra = blocker(8);
      return make({
        rows: 8,
        cols: 8,
        players: [a, b, extra.player],
        pieceTypes: [
          tipo('p1-peca', a, 'Peça', 'circle', '#1D4E89', 24, 'peca'),
          tipo('p2-peca', b, 'Peça', 'circle', '#C4462A', 24, 'peca'),
          extra.type,
        ],
        placements: [],
        marks: [],
        board: board({ light: '#F7F1E4', dark: '#E4D3B0' }),
        presetId: 'pah-tum',
        title: 'Pah Tum',
        hint: 'Primeiro coloquem os bloqueios. Depois preencham o tabuleiro. A contagem dos alinhamentos fica com vocês.',
      });
    },
  },
  {
    id: 'dai-hasami',
    name: 'Dai Hasami Shogi',
    category: 'Alinhamento',
    blurb: '16 peças nas duas primeiras linhas de cada lado.',
    build: () => rowsPreset('dai-hasami', 'Dai Hasami Shogi', [0, 1], [6, 7], 16, 'As peças começam nas duas linhas de cada lado. O alinhamento vocês observam; o tabuleiro não avisa.'),
  },
  {
    id: 'campanha',
    name: 'Campanha',
    category: 'Alinhamento',
    blurb: 'Um cavalo para cada jogador e marcas na reserva.',
    build: () => {
      const a = player('p1', 'Jogador 1', '#1D4E89');
      const b = player('p2', 'Jogador 2', '#C4462A');
      return make({
        rows: 8,
        cols: 8,
        players: [a, b],
        pieceTypes: [
          tipo('p1-cavalo', a, 'Cavalo', 'horse', '#1D4E89', 1, 'cavalo', true),
          tipo('p1-marca', a, 'Marca', 'circle', '#1D4E89', 16, 'marca'),
          tipo('p2-cavalo', b, 'Cavalo', 'horse', '#C4462A', 1, 'cavalo', true),
          tipo('p2-marca', b, 'Marca', 'circle', '#C4462A', 16, 'marca'),
        ],
        placements: [
          { typeId: 'p1-cavalo', row: 1, col: 2 },
          { typeId: 'p2-cavalo', row: 6, col: 5 },
        ],
        marks: [],
        board: green,
        presetId: 'campanha',
        title: 'Campanha',
        hint: 'Movam o cavalo e deixem uma marca na casa de onde ele saiu. A posição inicial dos cavalos é só uma sugestão.',
      });
    },
  },
  {
    id: 'intersecoes',
    name: 'Interseções',
    category: 'Alinhamento',
    blurb: 'Uma guia especial e peças na reserva para cada jogador.',
    build: () => {
      const a = player('p1', 'Jogador 1', '#1D4E89');
      const b = player('p2', 'Jogador 2', '#C4462A');
      return make({
        rows: 8,
        cols: 8,
        players: [a, b],
        pieceTypes: [
          tipo('p1-guia', a, 'Guia', 'star', '#1D4E89', 1, 'guia', true),
          tipo('p1-peca', a, 'Peça', 'circle', '#1D4E89', 16, 'peca'),
          tipo('p2-guia', b, 'Guia', 'star', '#C4462A', 1, 'guia', true),
          tipo('p2-peca', b, 'Peça', 'circle', '#C4462A', 16, 'peca'),
        ],
        placements: [],
        marks: [],
        board: board({ light: '#F7F1E4', dark: '#E4D3B0' }),
        presetId: 'intersecoes',
        title: 'Interseções',
        hint: 'A guia do jogador 1 anda na coluna a; a do jogador 2, na linha 8. Coloquem a peça na casa em que fila e coluna se cruzam. Se a casa já tiver dono, usem Virar cor.',
      });
    },
  },
  {
    id: 'halma',
    name: 'Halma',
    category: 'Deslocamento',
    blurb: '10 peças no canto de cada jogador.',
    build: () => {
      const a = player('p1', 'Jogador 1', '#1D4E89');
      const b = player('p2', 'Jogador 2', '#C4462A');
      return make({
        rows: 8,
        cols: 8,
        players: [a, b],
        pieceTypes: [
          tipo('p1-peca', a, 'Peça', 'circle', '#1D4E89', 10, 'peca'),
          tipo('p2-peca', b, 'Peça', 'circle', '#C4462A', 10, 'peca'),
        ],
        placements: [...camp('p1-peca', 0, 0, 1, 1, 4), ...camp('p2-peca', 7, 7, -1, -1, 4)],
        marks: [],
        board: board({ light: '#F7F1E4', dark: '#D9CBB2' }),
        presetId: 'halma',
        title: 'Halma',
        hint: 'As peças começam em cantos opostos. Para saltar, arrastem a peça direto até a casa de destino.',
      });
    },
  },
  {
    id: 'halma4',
    name: 'Halma a quatro',
    category: 'Deslocamento',
    blurb: 'Quatro cantos, seis peças cada.',
    build: () => {
      const players = [
        player('p1', 'Jogador 1', '#1D4E89'),
        player('p2', 'Jogador 2', '#C4462A'),
        player('p3', 'Jogador 3', '#2F7D4A'),
        player('p4', 'Jogador 4', '#6B3FA0'),
      ];
      const p0 = players[0];
      const p1 = players[1];
      const p2 = players[2];
      const p3 = players[3];
      if (!p0 || !p1 || !p2 || !p3) return createDefaultDraft();
      return make({
        rows: 8,
        cols: 8,
        players,
        pieceTypes: players.map((owner) => tipo(`${owner.id}-peca`, owner, 'Peça', 'circle', owner.color, 6, 'peca')),
        placements: [
          ...camp('p1-peca', 0, 0, 1, 1, 3),
          ...camp('p2-peca', 0, 7, 1, -1, 3),
          ...camp('p3-peca', 7, 0, -1, 1, 3),
          ...camp('p4-peca', 7, 7, -1, -1, 3),
        ],
        marks: [],
        board: board({ light: '#F7F1E4', dark: '#D9CBB2' }),
        presetId: 'halma4',
        title: 'Halma a quatro',
        hint: 'Cada jogador sai de um canto.',
      });
    },
  },
  {
    id: 'peoes',
    name: 'Batalha dos Peões',
    category: 'Deslocamento',
    blurb: 'Oito peões na segunda linha de cada lado.',
    build: () => {
      const a = player('p1', 'Brancos', '#8D5A32');
      const b = player('p2', 'Pretos', '#1F2933');
      return make({
        rows: 8,
        cols: 8,
        players: [a, b],
        pieceTypes: [
          tipo('p1-peao', a, 'Peão', 'pawn', '#F4EFE4', 8, 'peao'),
          tipo('p2-peao', b, 'Peão', 'pawn', '#1F2933', 8, 'peao'),
        ],
        placements: [...ranks('p1-peao', [1], 8), ...ranks('p2-peao', [6], 8)],
        marks: [],
        board: wood,
        presetId: 'peoes',
        title: 'Batalha dos Peões',
        hint: 'Os peões começam na segunda linha. Capturas e o avanço de duas casas ficam a cargo de vocês.',
      });
    },
  },
  {
    id: 'gogol',
    name: 'Gogol',
    category: 'Deslocamento',
    blurb: 'Oito soldados na primeira linha e um rei na reserva.',
    build: () => {
      const a = player('p1', 'Jogador 1', '#1D4E89');
      const b = player('p2', 'Jogador 2', '#C4462A');
      return make({
        rows: 8,
        cols: 8,
        players: [a, b],
        pieceTypes: [
          tipo('p1-soldado', a, 'Soldado', 'pawn', '#1D4E89', 8, 'soldado'),
          tipo('p1-rei', a, 'Rei', 'crown', '#1D4E89', 1, 'rei', true),
          tipo('p2-soldado', b, 'Soldado', 'pawn', '#C4462A', 8, 'soldado'),
          tipo('p2-rei', b, 'Rei', 'crown', '#C4462A', 1, 'rei', true),
        ],
        placements: [...ranks('p1-soldado', [0], 8), ...ranks('p2-soldado', [7], 8)],
        marks: [],
        board: wood,
        presetId: 'gogol',
        title: 'Gogol',
        hint: 'O rei está na reserva. Coloquem-no nas quatro linhas centrais, longe da segunda linha de cada lado.',
      });
    },
  },
  {
    id: 'epaminondas',
    name: 'Epaminondas',
    category: 'Deslocamento',
    blurb: '16 peças em duas fileiras de cada lado.',
    build: () =>
      rowsPreset(
        'epaminondas',
        'Epaminondas',
        [0, 1],
        [6, 7],
        16,
        'Movam a falange arrastando as peças até a casa combinada e retirem o que for capturado.',
      ),
  },
  {
    id: 'dama-turca',
    name: 'Dama Turca',
    category: 'Captura',
    blurb: '16 peões na segunda e na terceira linhas. A dama entra por promoção.',
    build: () => {
      const a = player('p1', 'Claros', '#8D5A32');
      const b = player('p2', 'Escuros', '#1F2933');
      return make({
        rows: 8,
        cols: 8,
        players: [a, b],
        pieceTypes: [
          tipo('p1-peao', a, 'Peão', 'circle', '#F4EFE4', 16, 'peao'),
          tipo('p1-dama', a, 'Dama', 'crown', '#F4EFE4', 0, 'dama', true),
          tipo('p2-peao', b, 'Peão', 'circle', '#1F2933', 16, 'peao'),
          tipo('p2-dama', b, 'Dama', 'crown', '#1F2933', 0, 'dama', true),
        ],
        placements: [...ranks('p1-peao', [1, 2], 8), ...ranks('p2-peao', [5, 6], 8)],
        marks: [],
        board: board({ pattern: 'solid', solid: '#E7D3A8', light: '#F8E7C4', dark: '#C4844A' }),
        presetId: 'dama-turca',
        title: 'Dama Turca',
        hint: 'Os peões ocupam a segunda e a terceira linhas. Ao chegar do outro lado, usem Promover para virar dama.',
      });
    },
  },
  {
    id: 'hasami',
    name: 'Hasami Shogi',
    category: 'Captura',
    blurb: 'Oito peças na primeira linha de cada lado. Vale também para Petteia.',
    build: () =>
      rowsPreset(
        'hasami',
        'Hasami Shogi',
        [0],
        [7],
        8,
        'Peças na primeira linha. Na captura por custódia, retirem a peça cercada.',
      ),
  },
  {
    id: 'latrunculi',
    name: 'Latrunculi',
    category: 'Captura',
    blurb: 'Oito soldados na primeira linha e um rei na reserva.',
    build: () => {
      const a = player('p1', 'Jogador 1', '#1D4E89');
      const b = player('p2', 'Jogador 2', '#C4462A');
      return make({
        rows: 8,
        cols: 8,
        players: [a, b],
        pieceTypes: [
          tipo('p1-soldado', a, 'Soldado', 'circle', '#1D4E89', 8, 'soldado'),
          tipo('p1-rei', a, 'Rei', 'crown', '#1D4E89', 1, 'rei', true),
          tipo('p2-soldado', b, 'Soldado', 'circle', '#C4462A', 8, 'soldado'),
          tipo('p2-rei', b, 'Rei', 'crown', '#C4462A', 1, 'rei', true),
        ],
        placements: [...ranks('p1-soldado', [0], 8), ...ranks('p2-soldado', [7], 8)],
        marks: [],
        board: wood,
        presetId: 'latrunculi',
        title: 'Latrunculi',
        hint: 'O rei começa na reserva. Se a regra de vocês diz que ele não é capturado, simplesmente não retirem essa peça.',
      });
    },
  },
  {
    id: 'mak-yek',
    name: 'Mak-Yek',
    category: 'Captura',
    blurb: '16 peças nas fileiras 1 e 3 de um lado, 6 e 8 do outro.',
    build: () =>
      rowsPreset(
        'mak-yek',
        'Mak-Yek',
        [0, 2],
        [5, 7],
        16,
        'Peças nas fileiras 1 e 3 de um lado e 6 e 8 do outro. Retirem à mão o que for capturado por custódia ou por intervenção.',
      ),
  },
  {
    id: 'ming-mang',
    name: 'Ming Mang',
    category: 'Captura',
    blurb: '14 peças nas bordas: coluna a e fileira 1 contra coluna h e fileira 8.',
    build: () => {
      const a = player('p1', 'Jogador 1', '#1D4E89');
      const b = player('p2', 'Jogador 2', '#C4462A');
      return make({
        rows: 8,
        cols: 8,
        players: [a, b],
        pieceTypes: [
          tipo('p1-peca', a, 'Peça', 'circle', '#1D4E89', 14, 'peca'),
          tipo('p2-peca', b, 'Peça', 'circle', '#C4462A', 14, 'peca'),
        ],
        placements: [
          ...stamp('p1-peca', where(8, 8, (row, col) => col === 0 || (row === 0 && col < 7))),
          ...stamp('p2-peca', where(8, 8, (row, col) => col === 7 || (row === 7 && col > 0))),
        ],
        marks: [],
        board: board({ light: '#F7F1E4', dark: '#E4D3B0' }),
        presetId: 'ming-mang',
        title: 'Ming Mang',
        hint: 'Quando uma peça for conquistada, usem Virar cor em vez de retirá-la.',
      });
    },
  },
  {
    id: 'linhas',
    name: 'Linhas de Ação',
    category: 'Território',
    blurb: '12 peças nas bordas, com os cantos livres.',
    build: () => {
      const a = player('p1', 'Jogador 1', '#1D4E89');
      const b = player('p2', 'Jogador 2', '#C4462A');
      return make({
        rows: 8,
        cols: 8,
        players: [a, b],
        pieceTypes: [
          tipo('p1-peca', a, 'Peça', 'circle', '#1D4E89', 12, 'peca'),
          tipo('p2-peca', b, 'Peça', 'circle', '#C4462A', 12, 'peca'),
        ],
        placements: [
          ...stamp('p1-peca', where(8, 8, (row, col) => (row === 0 || row === 7) && col >= 1 && col <= 6)),
          ...stamp('p2-peca', where(8, 8, (row, col) => (col === 0 || col === 7) && row >= 1 && row <= 6)),
        ],
        marks: [],
        board: board({ light: '#F7F1E4', dark: '#D9CBB2' }),
        presetId: 'linhas',
        title: 'Linhas de Ação',
        hint: 'Para capturar, retirem a peça adversária e movam a de vocês para a casa liberada. O tabuleiro não conta o tamanho do passo.',
      });
    },
  },
  {
    id: 'se-liga',
    name: 'Se Liga',
    category: 'Território',
    blurb: '12 peças na reserva. A primeira pode ir numa casa central.',
    build: () => {
      const a = player('p1', 'Jogador 1', '#1D4E89');
      const b = player('p2', 'Jogador 2', '#C4462A');
      return make({
        rows: 8,
        cols: 8,
        players: [a, b],
        pieceTypes: [
          tipo('p1-peca', a, 'Peça', 'circle', '#1D4E89', 12, 'peca'),
          tipo('p2-peca', b, 'Peça', 'circle', '#C4462A', 12, 'peca'),
        ],
        placements: [],
        marks: [
          { row: 3, col: 3, mark: 'marked' },
          { row: 3, col: 4, mark: 'marked' },
          { row: 4, col: 3, mark: 'marked' },
          { row: 4, col: 4, mark: 'marked' },
        ],
        board: green,
        presetId: 'se-liga',
        title: 'Se Liga',
        hint: 'As casas centrais d4, e4, d5 e e5 estão destacadas para a primeira peça. Grupos que saírem da conexão vocês retiram à mão.',
      });
    },
  },
  {
    id: 'szkwa',
    name: 'Sz’kwa / Go',
    category: 'Território',
    blurb: 'Tabuleiro 4×4, com as pedras nos cruzamentos da grade.',
    build: () => goPreset(),
  },
  {
    id: 'envio',
    name: 'Envio',
    category: 'Território',
    blurb: 'Quatro peças já no tabuleiro e o restante na reserva.',
    build: () => {
      const a = player('p1', 'Jogador 1', '#1D4E89');
      const b = player('p2', 'Jogador 2', '#C4462A');
      return make({
        rows: 8,
        cols: 8,
        players: [a, b],
        pieceTypes: [
          tipo('p1-peca', a, 'Pedra', 'circle', '#1D4E89', 24, 'pedra'),
          tipo('p2-peca', b, 'Pedra', 'circle', '#C4462A', 24, 'pedra'),
        ],
        placements: [
          { typeId: 'p1-peca', row: 2, col: 2 },
          { typeId: 'p1-peca', row: 5, col: 5 },
          { typeId: 'p2-peca', row: 2, col: 5 },
          { typeId: 'p2-peca', row: 5, col: 2 },
        ],
        marks: [],
        board: board({ light: '#E7D7B1', dark: '#C4A46A' }),
        presetId: 'envio',
        title: 'Envio',
        hint: 'Há quatro pedras iniciais para a partida começar. Ajustem a posição se quiserem copiar a figura do livro e coloquem os grupos a partir da reserva.',
      });
    },
  },
];

function gomoku(intersections: boolean): DraftConfig {
  const a = player('p1', 'Pretas', '#1B1B1B');
  const b = player('p2', 'Brancas', '#8A8178');
  return make({
    rows: 8,
    cols: 8,
    players: [a, b],
    pieceTypes: [
      tipo('p1-peca', a, 'Pedra', 'circle', '#1B1B1B', 32, 'pedra'),
      tipo('p2-peca', b, 'Pedra', 'circle', '#F7F7F4', 32, 'pedra'),
    ],
    placements: [],
    marks: [],
    board: board({
      light: '#E7D7B1',
      dark: '#C4A46A',
      solid: '#E7D7B1',
      pattern: intersections ? 'solid' : 'checker',
      intersections,
    }),
    presetId: intersections ? 'gomoku-inter' : 'gomoku',
    title: intersections ? 'Gomoku nas interseções' : 'Gomoku / Quina',
    hint: intersections
      ? 'As pedras entram nos cruzamentos. Na Quina, a captura de um par é manual: enviem as duas peças para as capturadas.'
      : 'As pedras começam na reserva. Na Quina, retirem o par capturado. O livro também permite jogar nas casas do 8×8.',
  });
}

function goPreset(): DraftConfig {
  const a = player('p1', 'Pretas', '#1B1B1B');
  const b = player('p2', 'Brancas', '#8A8178');
  return make({
    rows: 5,
    cols: 5,
    players: [a, b],
    pieceTypes: [
      tipo('p1-peca', a, 'Pedra', 'circle', '#1B1B1B', 16, 'pedra'),
      tipo('p2-peca', b, 'Pedra', 'circle', '#F7F7F4', 16, 'pedra'),
    ],
    placements: [],
    marks: [],
    board: board({
      light: '#E7D7B1',
      dark: '#C4A46A',
      solid: '#E7D7B1',
      pattern: 'solid',
      intersections: true,
    }),
    presetId: 'szkwa',
    title: 'Sz’kwa / Go',
    hint: 'As pedras entram nos cruzamentos da grade. Retirem o grupo que perder todas as casas livres ao redor.',
  });
}

function rowsPreset(
  id: string,
  title: string,
  rowsA: number[],
  rowsB: number[],
  count: number,
  hint: string,
): DraftConfig {
  const a = player('p1', 'Jogador 1', '#1D4E89');
  const b = player('p2', 'Jogador 2', '#C4462A');
  return make({
    rows: 8,
    cols: 8,
    players: [a, b],
    pieceTypes: [
      tipo('p1-peca', a, 'Peça', 'circle', '#1D4E89', count, 'peca'),
      tipo('p2-peca', b, 'Peça', 'circle', '#C4462A', count, 'peca'),
    ],
    placements: [...ranks('p1-peca', rowsA, 8), ...ranks('p2-peca', rowsB, 8)],
    marks: [],
    board: wood,
    presetId: id,
    title,
    hint,
  });
}

export function buildPreset(id: string): DraftConfig | null {
  return PRESETS.find((preset) => preset.id === id)?.build() ?? null;
}

export const PRESET_FILTERS = ['Todos', 'Rápidos', 'Bloqueio', 'Alinhamento', 'Deslocamento', 'Captura', 'Território'] as const;
