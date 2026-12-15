import { cellName, markKey } from './labels.ts';
import { toPieceType, uid } from './draft.ts';
import type {
  BoardStyle,
  CellMark,
  DraftConfig,
  MatchState,
  Piece,
  PieceType,
  Player,
  Position,
  StoredMark,
} from './types.ts';

export interface NoticeEffect {
  text: string;
  tone: 'info' | 'warning';
}

export interface MatchEffect {
  match: MatchState;
  notice?: NoticeEffect;
}

function ok(match: MatchState): MatchEffect {
  return { match };
}

function warn(match: MatchState, text: string): MatchEffect {
  return { match, notice: { text, tone: 'warning' } };
}

export function playingPlayers(players: Player[]): Player[] {
  return players.filter((player) => player.plays);
}

export function canMovePiece(_match: MatchState, _piece: Piece): boolean {
  return true;
}

function commit(match: MatchState, present: Position, clearSelection = true): MatchState {
  return {
    ...match,
    past: [...match.past, match.present].slice(-80),
    present,
    future: [],
    selectedId: clearSelection ? null : match.selectedId,
  };
}

export function createMatch(draft: DraftConfig): MatchState {
  const pieces: Piece[] = [];
  const occupied = new Set<string>();
  for (const type of draft.pieceTypes) {
    const placed = draft.placements.filter(
      (placement) =>
        placement.typeId === type.id &&
        placement.row < draft.rows &&
        placement.col < draft.cols &&
        !occupied.has(markKey(placement.row, placement.col)),
    );
    const usable = placed.slice(0, type.count);
    for (const placement of usable) {
      occupied.add(markKey(placement.row, placement.col));
      pieces.push({
        id: uid('pc'),
        typeId: type.id,
        baseTypeId: type.id,
        ownerId: type.playerId,
        zone: { kind: 'board', row: placement.row, col: placement.col },
      });
    }
    const reserve = Math.max(0, type.count - usable.length);
    for (let index = 0; index < reserve; index += 1) {
      pieces.push({
        id: uid('pc'),
        typeId: type.id,
        baseTypeId: type.id,
        ownerId: type.playerId,
        zone: { kind: 'reserve', playerId: type.playerId },
      });
    }
  }
  const marks: Record<string, StoredMark> = {};
  for (const mark of draft.marks) {
    if (mark.row < draft.rows && mark.col < draft.cols) marks[markKey(mark.row, mark.col)] = mark.mark;
  }
  const position: Position = { pieces, marks, turnIndex: 0 };
  return {
    rows: draft.rows,
    cols: draft.cols,
    players: draft.players.map((player) => ({ ...player })),
    pieceTypes: draft.pieceTypes.map(toPieceType),
    board: { ...draft.board },
    title: draft.title,
    hint: draft.hint,
    started: false,
    selectedId: null,
    initial: structuredClone(position),
    past: [],
    present: position,
    future: [],
  };
}

export function selectPiece(match: MatchState, pieceId: string | null): MatchState {
  return { ...match, selectedId: pieceId };
}

export function movePiece(match: MatchState, pieceId: string, row: number, col: number): MatchEffect {
  const piece = match.present.pieces.find((item) => item.id === pieceId);
  if (!piece) return ok(match);
  if (row < 0 || col < 0 || row >= match.rows || col >= match.cols) return ok(match);
  if (piece.zone.kind === 'board' && piece.zone.row === row && piece.zone.col === col) return ok(match);
  const occupant = match.present.pieces.find(
    (item) => item.id !== pieceId && item.zone.kind === 'board' && item.zone.row === row && item.zone.col === col,
  );
  if (!match.started && piece.zone.kind === 'reserve') {
    if (occupant) {
      return warn(match, `A casa ${cellName(row, col)} já tem uma peça. Mova a outra antes.`);
    }
    const placed: Piece = {
      id: uid('pc'),
      typeId: piece.typeId,
      baseTypeId: piece.baseTypeId,
      ownerId: piece.ownerId,
      zone: { kind: 'board', row, col },
    };
    return ok(commit(match, { ...match.present, pieces: [...match.present.pieces, placed] }));
  }
  if (occupant) {
    if (!match.started) {
      return warn(match, `A casa ${cellName(row, col)} já tem uma peça. Mova a outra antes.`);
    }
    if (occupant.ownerId === piece.ownerId) {
      return warn(match, `A casa ${cellName(row, col)} já tem uma peça sua.`);
    }
    const occupantOwner = match.players.find((player) => player.id === occupant.ownerId);
    if (!occupantOwner?.plays) {
      return warn(match, `A casa ${cellName(row, col)} já tem uma peça. Mova a outra antes.`);
    }
    const pieces = match.present.pieces.map((item) => {
      if (item.id === occupant.id) return { ...item, zone: { kind: 'captured' as const, byPlayerId: piece.ownerId } };
      if (item.id === pieceId) return { ...item, zone: { kind: 'board' as const, row, col } };
      return item;
    });
    return ok(commit(match, { ...match.present, pieces }));
  }
  const pieces = match.present.pieces.map((item) =>
    item.id === pieceId ? { ...item, zone: { kind: 'board' as const, row, col } } : item,
  );
  return ok(commit(match, { ...match.present, pieces }));
}

export function capturePiece(match: MatchState, pieceId: string, byPlayerId?: string): MatchEffect {
  const piece = match.present.pieces.find((item) => item.id === pieceId);
  if (!piece) return ok(match);
  const players = playingPlayers(match.players);
  const fallback = players.find((player) => player.id !== piece.ownerId)?.id;
  const capturerId = byPlayerId ?? fallback;
  if (!capturerId) return warn(match, 'Não há jogador para receber a captura.');
  if (piece.ownerId === capturerId) {
    return warn(match, 'Capture uma peça do adversário, não a sua.');
  }
  if (piece.zone.kind === 'captured' && piece.zone.byPlayerId === capturerId) return ok(match);
  const pieces = match.present.pieces.map((item) =>
    item.id === pieceId ? { ...item, zone: { kind: 'captured' as const, byPlayerId: capturerId } } : item,
  );
  return ok(commit(match, { ...match.present, pieces }));
}

export function sendToReserve(match: MatchState, pieceId: string): MatchEffect {
  const piece = match.present.pieces.find((item) => item.id === pieceId);
  if (!piece) return ok(match);
  if (piece.zone.kind === 'reserve' && piece.zone.playerId === piece.ownerId) return ok(match);
  const pieces = match.present.pieces.map((item) =>
    item.id === pieceId ? { ...item, zone: { kind: 'reserve' as const, playerId: item.ownerId } } : item,
  );
  return ok(commit(match, { ...match.present, pieces }));
}

function normalType(types: PieceType[], ownerId: string, role: string): PieceType | undefined {
  return (
    types.find((type) => type.playerId === ownerId && !type.special && type.role === role) ??
    types.find((type) => type.playerId === ownerId && !type.special)
  );
}

export function promotePiece(match: MatchState, pieceId: string, typeId?: string): MatchEffect {
  const piece = match.present.pieces.find((item) => item.id === pieceId);
  if (!piece) return ok(match);
  const specials = match.pieceTypes.filter((type) => type.playerId === piece.ownerId && type.special);
  if (specials.length === 0) {
    return warn(match, 'Este jogador não tem peça especial. Crie uma na configuração.');
  }
  const next = typeId ? specials.find((type) => type.id === typeId) : specials[0];
  if (!next) return warn(match, 'Escolha uma peça especial deste jogador.');
  if (piece.typeId === next.id) return ok(match);
  const pieces = match.present.pieces.map((item) => (item.id === pieceId ? { ...item, typeId: next.id } : item));
  return ok(commit(match, { ...match.present, pieces }, false));
}

export function demotePiece(match: MatchState, pieceId: string): MatchEffect {
  const piece = match.present.pieces.find((item) => item.id === pieceId);
  if (!piece) return ok(match);
  const current = match.pieceTypes.find((type) => type.id === piece.typeId);
  if (!current?.special) return warn(match, 'Esta peça já está na forma comum.');
  const base =
    match.pieceTypes.find((type) => type.id === piece.baseTypeId && type.playerId === piece.ownerId && !type.special) ??
    normalType(match.pieceTypes, piece.ownerId, current.role);
  if (!base) return warn(match, 'Não há forma comum para esta peça.');
  const pieces = match.present.pieces.map((item) => (item.id === pieceId ? { ...item, typeId: base.id } : item));
  return ok(commit(match, { ...match.present, pieces }, false));
}

export function flipPiece(match: MatchState, pieceId: string): MatchEffect {
  const piece = match.present.pieces.find((item) => item.id === pieceId);
  if (!piece) return ok(match);
  const players = playingPlayers(match.players);
  if (players.length < 2) return warn(match, 'É preciso de outro jogador para virar a cor.');
  const index = players.findIndex((player) => player.id === piece.ownerId);
  const target = index === -1 ? players[0] : players[(index + 1) % players.length];
  if (!target || target.id === piece.ownerId) return warn(match, 'Não há outra cor para esta peça.');
  const current = match.pieceTypes.find((type) => type.id === piece.typeId);
  const next =
    match.pieceTypes.find(
      (type) => type.playerId === target.id && type.role === current?.role && type.special === Boolean(current?.special),
    ) ??
    match.pieceTypes.find((type) => type.playerId === target.id && type.special === Boolean(current?.special)) ??
    match.pieceTypes.find((type) => type.playerId === target.id);
  if (!next) return warn(match, 'O outro jogador não tem uma peça correspondente.');
  const base = next.special ? (normalType(match.pieceTypes, target.id, next.role)?.id ?? next.id) : next.id;
  const pieces = match.present.pieces.map((item) =>
    item.id === pieceId ? { ...item, ownerId: target.id, typeId: next.id, baseTypeId: base } : item,
  );
  return ok(commit(match, { ...match.present, pieces }, false));
}

export function setMark(match: MatchState, row: number, col: number, mark: CellMark): MatchEffect {
  if (row < 0 || col < 0 || row >= match.rows || col >= match.cols) return ok(match);
  const key = markKey(row, col);
  const current = match.present.marks[key] ?? 'none';
  if (current === mark) return ok(match);
  const marks = { ...match.present.marks };
  if (mark === 'none') delete marks[key];
  else marks[key] = mark;
  return ok(commit(match, { ...match.present, marks }, false));
}

export function clearMarks(match: MatchState): MatchEffect {
  if (Object.keys(match.present.marks).length === 0) return ok(match);
  return ok(commit(match, { ...match.present, marks: {} }, false));
}

export function canRemovePlayer(match: MatchState, playerId: string): boolean {
  const player = match.players.find((item) => item.id === playerId);
  if (!player) return false;
  if (!player.plays) return true;
  const playing = playingPlayers(match.players);
  if (playing.length <= 2) return false;
  return playing.findIndex((item) => item.id === playerId) >= 2;
}

function dropPlayerPieces(pieces: Piece[], playerId: string): Piece[] {
  return pieces
    .filter((piece) => piece.ownerId !== playerId)
    .map((piece) => {
      if (piece.zone.kind === 'captured' && piece.zone.byPlayerId === playerId) {
        return { ...piece, zone: { kind: 'reserve' as const, playerId: piece.ownerId } };
      }
      if (piece.zone.kind === 'reserve' && piece.zone.playerId === playerId) {
        return { ...piece, zone: { kind: 'reserve' as const, playerId: piece.ownerId } };
      }
      return piece;
    });
}

export function removePlayer(match: MatchState, playerId: string): MatchEffect {
  if (!canRemovePlayer(match, playerId)) {
    return warn(match, 'A partida precisa manter pelo menos os jogadores 1 e 2.');
  }
  const players = match.players.filter((player) => player.id !== playerId);
  const pieceTypes = match.pieceTypes.filter((type) => type.playerId !== playerId);
  const present = { ...match.present, pieces: dropPlayerPieces(match.present.pieces, playerId) };
  const initial = {
    ...match.initial,
    pieces: dropPlayerPieces(match.initial.pieces, playerId),
  };
  return ok({
    ...match,
    players,
    pieceTypes,
    present,
    initial,
    past: [],
    future: [],
    selectedId: present.pieces.some((piece) => piece.id === match.selectedId) ? match.selectedId : null,
  });
}

export function undo(match: MatchState): MatchState {
  const previous = match.past[match.past.length - 1];
  if (!previous) return match;
  return {
    ...match,
    past: match.past.slice(0, -1),
    future: [match.present, ...match.future],
    present: previous,
    selectedId: null,
  };
}

export function redo(match: MatchState): MatchState {
  const next = match.future[0];
  if (!next) return match;
  return {
    ...match,
    past: [...match.past, match.present],
    future: match.future.slice(1),
    present: next,
    selectedId: null,
  };
}

function stockByType(pieces: Piece[]): Map<string, number> {
  const stock = new Map<string, number>();
  for (const piece of pieces) {
    stock.set(piece.typeId, (stock.get(piece.typeId) ?? 0) + 1);
  }
  return stock;
}

function restockReserve(match: MatchState): Position {
  const stock = stockByType(match.initial.pieces);
  const kept = match.present.pieces.filter((piece) => piece.zone.kind !== 'reserve');
  const used = stockByType(kept);
  const extras: Piece[] = [];
  for (const [typeId, total] of stock) {
    const remaining = Math.max(0, total - (used.get(typeId) ?? 0));
    const sample =
      match.initial.pieces.find((piece) => piece.typeId === typeId) ??
      kept.find((piece) => piece.typeId === typeId);
    if (!sample) continue;
    for (let index = 0; index < remaining; index += 1) {
      extras.push({
        id: uid('pc'),
        typeId: sample.typeId,
        baseTypeId: sample.baseTypeId,
        ownerId: sample.ownerId,
        zone: { kind: 'reserve', playerId: sample.ownerId },
      });
    }
  }
  return { ...match.present, pieces: [...kept, ...extras] };
}

export function beginMatch(match: MatchState): MatchState {
  if (match.started) return match;
  const present = { ...restockReserve(match), turnIndex: 0 };
  return {
    ...match,
    started: true,
    initial: structuredClone(present),
    present,
    past: [],
    future: [],
    selectedId: null,
  };
}

export function endMatch(match: MatchState): MatchState {
  if (!match.started) return match;
  return {
    ...match,
    started: false,
    present: structuredClone(match.initial),
    past: [],
    future: [],
    selectedId: null,
  };
}

export function restartMatch(match: MatchState): MatchState {
  return {
    ...match,
    present: structuredClone(match.initial),
    past: [],
    future: [],
    selectedId: null,
  };
}

export function setMatchBoard(match: MatchState, board: BoardStyle): MatchState {
  return { ...match, board };
}
