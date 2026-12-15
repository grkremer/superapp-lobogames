import { useContext } from 'react';
import { GameContext, type GameContextValue } from './context.ts';

export function useGame(): GameContextValue {
  const value = useContext(GameContext);
  if (!value) throw new Error('useGame deve ficar dentro de GameProvider');
  return value;
}
