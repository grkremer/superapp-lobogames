import { createContext } from 'react';
import type { Action } from './reducer.ts';
import type { AppState } from '../domain/types.ts';

export interface GameContextValue {
  state: AppState;
  dispatch: (action: Action) => void;
}

export const GameContext = createContext<GameContextValue | null>(null);
