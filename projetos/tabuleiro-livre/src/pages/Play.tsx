import { Navigate } from 'react-router-dom';
import { PlayScreen } from '../components/PlayScreen.tsx';
import { useGame } from '../state/useGame.ts';

export default function Play() {
  const { state } = useGame();
  if (!state.match) {
    return <Navigate to="/" replace />;
  }
  return <PlayScreen />;
}
