import { Suspense } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { Box, CircularProgress } from 'ui-components';
import Router from './Router.tsx';
import { GameProvider } from './state/GameProvider.tsx';

function AppShell() {
  return (
    <GameProvider>
      <Suspense
        fallback={
          <Box
            sx={{
              minHeight: '100vh',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CircularProgress />
          </Box>
        }
      >
        <Router />
      </Suspense>
    </GameProvider>
  );
}

const router = createBrowserRouter([
  {
    path: '*',
    element: <AppShell />,
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
