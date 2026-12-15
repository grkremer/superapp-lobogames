import CasinoOutlined from '@mui/icons-material/CasinoOutlined';
import GridOnOutlined from '@mui/icons-material/GridOnOutlined';
import PlayArrowOutlined from '@mui/icons-material/PlayArrowOutlined';
import {
  Box,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from 'ui-components';
import { NavLink } from 'react-router-dom';
import { BrandMark } from './HeaderBar.tsx';
import { useGame } from '../state/useGame.ts';

export const DRAWER_WIDTH = 232;

const ITEMS = [
  { to: '/', label: 'Tabuleiro', icon: <GridOnOutlined />, end: true },
  { to: '/jogos', label: 'Jogos', icon: <CasinoOutlined />, end: false },
] as const;

type SideMenuProps = {
  mobileOpen: boolean;
  onClose: () => void;
  onBrandClick?: () => void;
  onTabuleiroClick?: () => boolean | void;
};

export function SideMenu({ mobileOpen, onClose, onBrandClick, onTabuleiroClick }: SideMenuProps) {
  const { state } = useGame();
  const showMatch = Boolean(state.match);

  const content = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', pt: 2 }} data-testid="side-menu">
      <Box
        component="button"
        type="button"
        data-testid="side-brand"
        aria-label="Tabuleiro Livre"
        onClick={() => {
          onBrandClick?.();
          onClose();
        }}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.25,
          px: 2,
          mb: 2,
          border: 0,
          bgcolor: 'transparent',
          color: 'inherit',
          font: 'inherit',
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <BrandMark size={36} />
        <Typography variant="subtitle1" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
          Tabuleiro Livre
        </Typography>
      </Box>
      <List sx={{ px: 1 }}>
        {ITEMS.map((item) => (
          <ListItemButton
            key={item.to}
            component={NavLink}
            to={item.to}
            end={item.end}
            data-testid={item.to === '/' ? 'nav-tabuleiro' : undefined}
            onClick={(event) => {
              if (item.to === '/') {
                const allowed = onTabuleiroClick?.();
                if (allowed === false) event.preventDefault();
              }
              onClose();
            }}
            sx={{
              borderRadius: 2,
              mb: 0.5,
              minHeight: 48,
              '&.active': {
                bgcolor: 'action.selected',
                color: 'primary.main',
                '& .MuiListItemIcon-root': { color: 'primary.main' },
              },
            }}
          >
            <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
            <ListItemText primary={item.label} primaryTypographyProps={{ fontWeight: 700 }} />
          </ListItemButton>
        ))}
        {showMatch ? (
          <ListItemButton
            component={NavLink}
            to="/partida"
            onClick={onClose}
            sx={{
              borderRadius: 2,
              minHeight: 48,
              '&.active': {
                bgcolor: 'action.selected',
                color: 'primary.main',
                '& .MuiListItemIcon-root': { color: 'primary.main' },
              },
            }}
          >
            <ListItemIcon sx={{ minWidth: 40 }}>
              <PlayArrowOutlined />
            </ListItemIcon>
            <ListItemText primary="Partida" primaryTypographyProps={{ fontWeight: 700 }} />
          </ListItemButton>
        ) : null}
      </List>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ mt: 'auto', px: 2, py: 1.5, lineHeight: 1.35 }}
      >
        Desenvolvido por Nikolas Cunha Chemale
      </Typography>
    </Box>
  );

  return (
    <>
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={onClose}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' },
        }}
      >
        {content}
      </Drawer>
      <Drawer
        variant="permanent"
        open
        sx={{
          display: { xs: 'none', md: 'block' },
          width: DRAWER_WIDTH,
          flexShrink: 0,
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' },
        }}
      >
        {content}
      </Drawer>
    </>
  );
}
