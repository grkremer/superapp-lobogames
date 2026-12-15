import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Snackbar, Typography } from 'ui-components';
import { HeaderBar } from './components/HeaderBar.tsx';
import { SideMenu } from './components/SideMenu.tsx';
import { useGame } from './state/useGame.ts';

export default function Layout() {
  const { state, dispatch } = useGame();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveMode, setLeaveMode] = useState<'back' | 'reset'>('back');
  const fill = useLocation().pathname === '/partida';

  const leaveMatch = () => {
    if (state.match) dispatch({ type: 'match/back' });
    setLeaveOpen(false);
    navigate('/');
  };

  const resetHome = () => {
    dispatch({ type: 'app/reset' });
    setLeaveOpen(false);
    navigate('/');
  };

  const onBrandClick = () => {
    if (state.match?.started) {
      setLeaveMode('back');
      setLeaveOpen(true);
      return;
    }
    leaveMatch();
  };

  const onTabuleiroClick = () => {
    if (state.match?.started) {
      setLeaveMode('reset');
      setLeaveOpen(true);
      return false;
    }
    resetHome();
    return true;
  };

  return (
    <Box
      sx={{
        display: 'flex',
        minHeight: '100dvh',
        height: fill ? '100dvh' : 'auto',
        overflow: fill ? 'hidden' : 'visible',
        bgcolor: 'background.default',
        color: 'text.primary',
      }}
    >
      <SideMenu
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onBrandClick={onBrandClick}
        onTabuleiroClick={onTabuleiroClick}
      />
      <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <HeaderBar onOpenMenu={() => setMobileOpen(true)} onBrandClick={onBrandClick} />
        <Box
          component="main"
          sx={{
            px: { xs: 1, sm: fill ? 2 : 3 },
            py: fill ? { xs: 0.75, md: 1 } : 3,
            maxWidth: fill ? 'none' : 1180,
            width: '100%',
            mx: fill ? 0 : 'auto',
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Outlet />
        </Box>
      </Box>
      <Dialog open={leaveOpen} onClose={() => setLeaveOpen(false)}>
        <DialogTitle>Sair da partida?</DialogTitle>
        <DialogContent>
          <Typography>Deseja mesmo sair da partida? O jogo em andamento será encerrado.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLeaveOpen(false)}>Cancelar</Button>
          <Button
            variant="contained"
            color="warning"
            data-testid="confirm-leave-match"
            onClick={leaveMode === 'reset' ? resetHome : leaveMatch}
          >
            Sair
          </Button>
        </DialogActions>
      </Dialog>
      {state.notice ? (
        <Snackbar
          open
          autoHideDuration={4200}
          onClose={(_, reason) => {
            if (reason === 'clickaway') return;
            dispatch({ type: 'dismissNotice' });
          }}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert
            severity={state.notice.tone === 'warning' ? 'warning' : 'info'}
            variant="filled"
            onClose={() => dispatch({ type: 'dismissNotice' })}
            sx={{ fontWeight: 700 }}
          >
            {state.notice.text}
          </Alert>
        </Snackbar>
      ) : null}
    </Box>
  );
}
