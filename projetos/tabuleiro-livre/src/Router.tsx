import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './Layout.tsx';

const Setup = lazy(() => import('./pages/Setup.tsx'));
const Games = lazy(() => import('./pages/Games.tsx'));
const Play = lazy(() => import('./pages/Play.tsx'));

function Router() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Setup />} />
        <Route path="jogos" element={<Games />} />
        <Route path="partida" element={<Play />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default Router;
