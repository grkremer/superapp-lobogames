import type { PieceShape } from 'ui-components';

export const BLOCKER_ID = 'bloqueio';
export const PLAYER_COLORS = ['#1D4E89', '#C23B22', '#2F7D4A', '#6B3FA0'] as const;
export const MIN_SIZE = 1;
export const MAX_SIZE = 8;
export const MAX_PIECES = 64;

export interface Player {
  id: string;
  name: string;
  color: string;
  plays: boolean;
}

export interface PieceType {
  id: string;
  playerId: string;
  name: string;
  shape: PieceShape;
  emoji: string;
  image?: string;
  color: string;
  special: boolean;
  role: string;
}

export interface PieceDraft extends PieceType {
  count: number;
}

export type Zone =
  | { kind: 'board'; row: number; col: number }
  | { kind: 'reserve'; playerId: string }
  | { kind: 'captured'; byPlayerId: string };

export interface Piece {
  id: string;
  typeId: string;
  baseTypeId: string;
  ownerId: string;
  zone: Zone;
}

export type CellMark = 'none' | 'blocked' | 'marked' | 'goal1' | 'goal2';
export type StoredMark = Exclude<CellMark, 'none'>;

export interface MarkPlacement {
  row: number;
  col: number;
  mark: StoredMark;
}

export interface Placement {
  typeId: string;
  row: number;
  col: number;
}

export interface BoardStyle {
  pattern: 'checker' | 'solid';
  light: string;
  dark: string;
  solid: string;
  showCoords: boolean;
  intersections: boolean;
}

export interface DraftConfig {
  rows: number;
  cols: number;
  players: Player[];
  pieceTypes: PieceDraft[];
  placements: Placement[];
  marks: MarkPlacement[];
  board: BoardStyle;
  presetId: string | null;
  title: string;
  hint: string;
}

export interface Position {
  pieces: Piece[];
  marks: Record<string, StoredMark>;
  turnIndex: number;
}

export interface MatchState {
  rows: number;
  cols: number;
  players: Player[];
  pieceTypes: PieceType[];
  board: BoardStyle;
  title: string;
  hint: string;
  started: boolean;
  selectedId: string | null;
  initial: Position;
  past: Position[];
  present: Position;
  future: Position[];
}

export interface Notice {
  id: number;
  text: string;
  tone: 'info' | 'warning';
}

export interface AppState {
  phase: 'setup' | 'play';
  step: 0 | 1 | 2;
  draft: DraftConfig;
  match: MatchState | null;
  notice: Notice | null;
  noticeSeq: number;
}
