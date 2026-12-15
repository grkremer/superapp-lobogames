import type { PieceShape } from 'ui-components';
import { clampCount, clampSize, markKey } from './labels.ts';
import {
  BLOCKER_ID,
  PLAYER_COLORS,
  type BoardStyle,
  type DraftConfig,
  type Piece,
  type PieceDraft,
  type Player,
  type StoredMark,
} from './types.ts';

let seq = 0;

export function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-${seq.toString(36)}`;
}

export function defaultBoard(): BoardStyle {
  return {
    pattern: 'checker',
    light: '#F6E7C1',
    dark: '#2F6B4F',
    solid: '#E7D3A8',
    showCoords: true,
    intersections: false,
  };
}

export function defaultTypeFor(player: Player, shape: PieceShape = 'circle'): PieceDraft {
  return {
    id: `${player.id}-peca`,
    playerId: player.id,
    name: 'Círculo',
    shape,
    emoji: '',
    image: '',
    color: player.color,
    special: false,
    count: 12,
    role: 'peca',
  };
}

export function createDefaultDraft(): DraftConfig {
  const players: Player[] = [
    { id: 'p1', name: 'Jogador 1', color: PLAYER_COLORS[0], plays: true },
    { id: 'p2', name: 'Jogador 2', color: PLAYER_COLORS[1], plays: true },
  ];
  return {
    rows: 8,
    cols: 8,
    players,
    pieceTypes: players.map((player) => defaultTypeFor(player)),
    placements: [],
    marks: [],
    board: defaultBoard(),
    presetId: null,
    title: 'Partida livre',
    hint: 'Mova, capture e marque casas como vocês combinarem. O tabuleiro não aplica regras.',
  };
}

export function prune(draft: DraftConfig): DraftConfig {
  const known = new Set(draft.pieceTypes.map((type) => type.id));
  const used = new Set<string>();
  const left = new Map(draft.pieceTypes.map((type) => [type.id, type.count]));
  const placements = [];
  for (const placement of draft.placements) {
    if (!known.has(placement.typeId)) continue;
    if (placement.row < 0 || placement.col < 0 || placement.row >= draft.rows || placement.col >= draft.cols) {
      continue;
    }
    const key = markKey(placement.row, placement.col);
    if (used.has(key)) continue;
    const remaining = left.get(placement.typeId) ?? 0;
    if (remaining <= 0) continue;
    used.add(key);
    left.set(placement.typeId, remaining - 1);
    placements.push(placement);
  }
  const marks = draft.marks.filter(
    (mark) => mark.row >= 0 && mark.col >= 0 && mark.row < draft.rows && mark.col < draft.cols,
  );
  return { ...draft, placements, marks };
}

export function setSize(draft: DraftConfig, rows: number, cols: number): DraftConfig {
  return prune({ ...draft, rows: clampSize(rows), cols: clampSize(cols) });
}

export function setPlayerCount(draft: DraftConfig, count: number): DraftConfig {
  const total = Math.min(4, Math.max(2, Math.round(count)));
  const extras = draft.players.filter((player) => !player.plays);
  const playing: Player[] = [];
  for (let index = 0; index < total; index += 1) {
    const id = `p${index + 1}`;
    const existing = draft.players.find((player) => player.id === id);
    playing.push(
      existing ?? {
        id,
        name: `Jogador ${index + 1}`,
        color: PLAYER_COLORS[index] ?? PLAYER_COLORS[0],
        plays: true,
      },
    );
  }
  const players = [...playing, ...extras];
  const keep = new Set(players.map((player) => player.id));
  let pieceTypes = draft.pieceTypes.filter((type) => keep.has(type.playerId));
  for (const player of playing) {
    if (!pieceTypes.some((type) => type.playerId === player.id)) {
      pieceTypes = [...pieceTypes, defaultTypeFor(player)];
    }
  }
  return prune({ ...draft, players, pieceTypes });
}

export function removeDraftPlayer(draft: DraftConfig, playerId: string): DraftConfig {
  const player = draft.players.find((item) => item.id === playerId);
  if (!player) return draft;
  if (player.plays) {
    const playing = draft.players.filter((item) => item.plays);
    if (playing.length <= 2) return draft;
    if (playing.findIndex((item) => item.id === playerId) < 2) return draft;
  }
  return prune({
    ...draft,
    players: draft.players.filter((item) => item.id !== playerId),
    pieceTypes: draft.pieceTypes.filter((type) => type.playerId !== playerId),
  });
}

export function setBlockers(draft: DraftConfig, enabled: boolean): DraftConfig {
  const has = draft.players.some((player) => player.id === BLOCKER_ID);
  if (enabled === has) return draft;
  if (enabled) {
    const player: Player = { id: BLOCKER_ID, name: 'Bloqueios', color: '#6D645B', plays: false };
    const type: PieceDraft = {
      id: 'bloqueio-peca',
      playerId: BLOCKER_ID,
      name: 'Bloqueio',
      shape: 'square',
      emoji: '',
      image: '',
      color: '#6D645B',
      special: false,
      count: 12,
      role: 'bloqueio',
    };
    return { ...draft, players: [...draft.players, player], pieceTypes: [...draft.pieceTypes, type] };
  }
  return prune({
    ...draft,
    players: draft.players.filter((player) => player.id !== BLOCKER_ID),
    pieceTypes: draft.pieceTypes.filter((type) => type.playerId !== BLOCKER_ID),
  });
}

export function updatePlayer(
  draft: DraftConfig,
  playerId: string,
  patch: Partial<Pick<Player, 'name' | 'color'>>,
): DraftConfig {
  const player = draft.players.find((item) => item.id === playerId);
  if (!player) return draft;
  const name = patch.name === undefined ? player.name : patch.name.slice(0, 24);
  const color = patch.color ?? player.color;
  const players = draft.players.map((item) => (item.id === playerId ? { ...item, name, color } : item));
  const pieceTypes = draft.pieceTypes.map((type) =>
    type.playerId === playerId && type.color === player.color ? { ...type, color } : type,
  );
  return { ...draft, players, pieceTypes };
}

export function updateType(
  draft: DraftConfig,
  typeId: string,
  patch: Partial<Omit<PieceDraft, 'id' | 'playerId'>>,
): DraftConfig {
  const pieceTypes = draft.pieceTypes.map((type) => {
    if (type.id !== typeId) return type;
    const next = { ...type, ...patch, id: type.id, playerId: type.playerId };
    if (patch.count !== undefined) next.count = clampCount(patch.count);
    if (patch.name !== undefined) next.name = patch.name.slice(0, 24);
    return next;
  });
  return prune({ ...draft, pieceTypes });
}

export function addType(draft: DraftConfig, playerId: string): DraftConfig {
  const player = draft.players.find((item) => item.id === playerId);
  if (!player) return draft;
  const type: PieceDraft = {
    id: uid('tipo'),
    playerId,
    name: 'Círculo',
    shape: 'circle',
    emoji: '⭐',
    image: '',
    color: player.color,
    special: false,
    count: 4,
    role: 'extra',
  };
  return { ...draft, pieceTypes: [...draft.pieceTypes, type] };
}

export function playerPieceCount(draft: DraftConfig, playerId: string): number {
  return draft.pieceTypes
    .filter((type) => type.playerId === playerId)
    .reduce((total, type) => total + type.count, 0);
}

export function allPlayersHavePieces(draft: DraftConfig): boolean {
  return draft.players.filter((player) => player.plays).every((player) => playerPieceCount(draft, player.id) >= 1);
}

export function canRemoveType(draft: DraftConfig, typeId: string): boolean {
  const type = draft.pieceTypes.find((item) => item.id === typeId);
  if (!type) return false;
  const owner = draft.players.find((player) => player.id === type.playerId);
  if (!owner?.plays) return true;
  return draft.pieceTypes.filter((item) => item.playerId === type.playerId).length > 1;
}

export function removeType(draft: DraftConfig, typeId: string): DraftConfig {
  if (!canRemoveType(draft, typeId)) return draft;
  return prune({
    ...draft,
    pieceTypes: draft.pieceTypes.filter((type) => type.id !== typeId),
  });
}

export function placeDraft(draft: DraftConfig, typeId: string, row: number, col: number): DraftConfig | 'full' | 'busy' {
  if (row < 0 || col < 0 || row >= draft.rows || col >= draft.cols) return draft;
  if (draft.placements.some((item) => item.row === row && item.col === col)) return 'busy';
  const type = draft.pieceTypes.find((item) => item.id === typeId);
  if (!type) return draft;
  const used = draft.placements.filter((item) => item.typeId === typeId).length;
  if (used >= type.count) return 'full';
  return { ...draft, placements: [...draft.placements, { typeId, row, col }] };
}

export function unplaceDraft(draft: DraftConfig, row: number, col: number): DraftConfig {
  return {
    ...draft,
    placements: draft.placements.filter((item) => item.row !== row || item.col !== col),
  };
}

export function previewPieces(draft: DraftConfig): Piece[] {
  return draft.placements.flatMap((placement) => {
    const type = draft.pieceTypes.find((item) => item.id === placement.typeId);
    if (!type || placement.row >= draft.rows || placement.col >= draft.cols) return [];
    return [
      {
        id: `preview-${placement.row}-${placement.col}`,
        typeId: type.id,
        baseTypeId: type.id,
        ownerId: type.playerId,
        zone: { kind: 'board' as const, row: placement.row, col: placement.col },
      },
    ];
  });
}

export function previewMarks(draft: DraftConfig): Record<string, StoredMark> {
  const marks: Record<string, StoredMark> = {};
  for (const mark of draft.marks) {
    if (mark.row < draft.rows && mark.col < draft.cols) marks[markKey(mark.row, mark.col)] = mark.mark;
  }
  return marks;
}

export function toPieceType(type: PieceDraft) {
  return {
    id: type.id,
    playerId: type.playerId,
    name: type.name,
    shape: type.shape,
    emoji: type.emoji,
    image: type.image,
    color: type.color,
    special: type.special,
    role: type.role,
  };
}
