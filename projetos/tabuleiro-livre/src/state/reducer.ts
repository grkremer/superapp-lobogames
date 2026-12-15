import {
  addType,
  allPlayersHavePieces,
  createDefaultDraft,
  placeDraft,
  removeDraftPlayer,
  removeType,
  setBlockers,
  setPlayerCount,
  setSize,
  unplaceDraft,
  updatePlayer,
  updateType,
} from '../domain/draft.ts';
import {
  beginMatch,
  capturePiece,
  clearMarks,
  createMatch,
  endMatch,
  demotePiece,
  flipPiece,
  movePiece,
  promotePiece,
  redo,
  removePlayer,
  restartMatch,
  selectPiece,
  sendToReserve,
  setMark,
  setMatchBoard,
  undo,
  type MatchEffect,
} from '../domain/match.ts';
import { buildPreset } from '../domain/presets.ts';
import type { AppState, BoardStyle, CellMark, DraftConfig, PieceDraft, Player } from '../domain/types.ts';

export type Action =
  | { type: 'draft/applyPreset'; presetId: string }
  | { type: 'draft/setSize'; rows: number; cols: number }
  | { type: 'draft/setPlayerCount'; count: number }
  | { type: 'draft/removePlayer'; playerId: string }
  | { type: 'draft/setBlockers'; enabled: boolean }
  | { type: 'draft/updatePlayer'; playerId: string; patch: Partial<Pick<Player, 'name' | 'color'>> }
  | { type: 'draft/updateType'; typeId: string; patch: Partial<Omit<PieceDraft, 'id' | 'playerId'>> }
  | { type: 'draft/addType'; playerId: string }
  | { type: 'draft/removeType'; typeId: string }
  | { type: 'draft/place'; typeId: string; row: number; col: number }
  | { type: 'draft/unplace'; row: number; col: number }
  | { type: 'draft/setBoard'; patch: Partial<BoardStyle> }
  | { type: 'draft/setStep'; step: 0 | 1 | 2 }
  | { type: 'match/start' }
  | { type: 'match/begin' }
  | { type: 'match/end' }
  | { type: 'match/back' }
  | { type: 'match/select'; pieceId: string | null }
  | { type: 'match/move'; pieceId: string; row: number; col: number }
  | { type: 'match/capture'; pieceId: string; byPlayerId?: string }
  | { type: 'match/reserve'; pieceId: string }
  | { type: 'match/promote'; pieceId: string; typeId?: string }
  | { type: 'match/demote'; pieceId: string }
  | { type: 'match/flip'; pieceId: string }
  | { type: 'match/mark'; row: number; col: number; mark: CellMark }
  | { type: 'match/clearMarks' }
  | { type: 'match/removePlayer'; playerId: string }
  | { type: 'match/undo' }
  | { type: 'match/redo' }
  | { type: 'match/restart' }
  | { type: 'match/board'; patch: Partial<BoardStyle> }
  | { type: 'app/reset' }
  | { type: 'dismissNotice' };

export function createInitialState(): AppState {
  return {
    phase: 'setup',
    step: 0,
    draft: createDefaultDraft(),
    match: null,
    notice: null,
    noticeSeq: 0,
  };
}

function withDraft(state: AppState, draft: DraftConfig, notice?: { text: string; tone: 'info' | 'warning' }): AppState {
  if (!notice) return { ...state, draft };
  return {
    ...state,
    draft,
    notice: { id: state.noticeSeq + 1, text: notice.text, tone: notice.tone },
    noticeSeq: state.noticeSeq + 1,
  };
}

function withMatch(state: AppState, effect: MatchEffect): AppState {
  if (!effect.notice) return { ...state, match: effect.match };
  return {
    ...state,
    match: effect.match,
    notice: { id: state.noticeSeq + 1, text: effect.notice.text, tone: effect.notice.tone },
    noticeSeq: state.noticeSeq + 1,
  };
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'draft/applyPreset': {
      const draft = buildPreset(action.presetId);
      if (!draft) return state;
      return { ...state, phase: 'setup', draft, step: 0, match: null };
    }
    case 'draft/setSize':
      return { ...state, draft: setSize(state.draft, action.rows, action.cols) };
    case 'draft/setPlayerCount':
      return { ...state, draft: setPlayerCount(state.draft, action.count) };
    case 'draft/removePlayer':
      return { ...state, draft: removeDraftPlayer(state.draft, action.playerId) };
    case 'draft/setBlockers':
      return { ...state, draft: setBlockers(state.draft, action.enabled) };
    case 'draft/updatePlayer':
      return { ...state, draft: updatePlayer(state.draft, action.playerId, action.patch) };
    case 'draft/updateType':
      return { ...state, draft: updateType(state.draft, action.typeId, action.patch) };
    case 'draft/addType':
      return { ...state, draft: addType(state.draft, action.playerId) };
    case 'draft/removeType':
      return { ...state, draft: removeType(state.draft, action.typeId) };
    case 'draft/place': {
      const next = placeDraft(state.draft, action.typeId, action.row, action.col);
      if (next === 'full') return withDraft(state, state.draft, { text: 'Essas peças já estão todas no tabuleiro.', tone: 'warning' });
      if (next === 'busy') return withDraft(state, state.draft, { text: 'Esta casa já está ocupada.', tone: 'warning' });
      return { ...state, draft: next };
    }
    case 'draft/unplace':
      return { ...state, draft: unplaceDraft(state.draft, action.row, action.col) };
    case 'draft/setBoard':
      return { ...state, draft: { ...state.draft, board: { ...state.draft.board, ...action.patch } } };
    case 'draft/setStep':
      if (action.step === 2 && !allPlayersHavePieces(state.draft)) return state;
      return { ...state, step: action.step };
    case 'match/start':
      if (!allPlayersHavePieces(state.draft)) return state;
      return { ...state, phase: 'play', match: createMatch(state.draft) };
    case 'match/back':
      if (!state.match) return { ...state, phase: 'setup' };
      return { ...state, phase: 'setup', draft: { ...state.draft, board: state.match.board }, match: null };
    case 'app/reset':
      return createInitialState();
    case 'dismissNotice':
      return { ...state, notice: null };
    default:
      break;
  }

  if (!state.match) return state;
  const match = state.match;
  switch (action.type) {
    case 'match/begin':
      return { ...state, match: beginMatch(match) };
    case 'match/end':
      return { ...state, match: endMatch(match) };
    case 'match/select':
      return { ...state, match: selectPiece(match, action.pieceId) };
    case 'match/move':
      return withMatch(state, movePiece(match, action.pieceId, action.row, action.col));
    case 'match/capture':
      return withMatch(state, capturePiece(match, action.pieceId, action.byPlayerId));
    case 'match/reserve':
      return withMatch(state, sendToReserve(match, action.pieceId));
    case 'match/promote':
      return withMatch(state, promotePiece(match, action.pieceId, action.typeId));
    case 'match/demote':
      return withMatch(state, demotePiece(match, action.pieceId));
    case 'match/flip':
      return withMatch(state, flipPiece(match, action.pieceId));
    case 'match/mark':
      return withMatch(state, setMark(match, action.row, action.col, action.mark));
    case 'match/clearMarks':
      return withMatch(state, clearMarks(match));
    case 'match/removePlayer':
      return withMatch(state, removePlayer(match, action.playerId));
    case 'match/undo':
      return { ...state, match: undo(match) };
    case 'match/redo':
      return { ...state, match: redo(match) };
    case 'match/restart':
      return { ...state, match: restartMatch(match) };
    case 'match/board':
      return { ...state, match: setMatchBoard(match, { ...match.board, ...action.patch }) };
    default:
      return state;
  }
}
