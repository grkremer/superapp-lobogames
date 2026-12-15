import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import MenuIcon from '@mui/icons-material/Menu';
import { AppBar, Box, IconButton, Toolbar, Typography, useThemeMode } from 'ui-components';

type HeaderBarProps = {
  onOpenMenu?: () => void;
  onBrandClick?: () => void;
};

export function BrandMark({ size = 42 }: { size?: number }) {
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        borderRadius: size > 38 ? 1.5 : 1,
        overflow: 'hidden',
        flex: '0 0 auto',
      }}
    >
      <Box sx={{ bgcolor: '#2F6B4F' }} />
      <Box sx={{ bgcolor: '#F6E7C1' }} />
      <Box sx={{ bgcolor: '#F6E7C1' }} />
      <Box sx={{ bgcolor: '#2F6B4F' }} />
    </Box>
  );
}

export function HeaderBar({ onOpenMenu, onBrandClick }: HeaderBarProps) {
  const { mode, toggleTheme } = useThemeMode();
  return (
    <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
      <Toolbar sx={{ gap: 1, minHeight: { xs: 52, md: 64 }, px: { xs: 1, sm: 2 }, alignItems: 'center' }}>
        {onOpenMenu ? (
          <IconButton
            size="large"
            aria-label="Abrir menu"
            onClick={onOpenMenu}
            sx={{ display: { xs: 'inline-flex', md: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
        ) : null}
        <Box
          component="button"
          type="button"
          data-testid="project-brand"
          aria-label="Tabuleiro Livre"
          onClick={onBrandClick}
          sx={{
            flex: 1,
            minWidth: 0,
            border: 0,
            p: 0,
            bgcolor: 'transparent',
            color: 'inherit',
            font: 'inherit',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            textAlign: 'left',
          }}
        >
          <Box sx={{ display: { xs: 'none', md: 'grid' } }}>
            <BrandMark />
          </Box>
          <Box sx={{ minWidth: 0, display: 'flex', alignItems: 'baseline', gap: 1.5 }}>
            <Typography variant="h6" component="span" sx={{ lineHeight: 1.2, whiteSpace: 'nowrap' }}>
              Tabuleiro Livre
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ display: { xs: 'none', lg: 'block' }, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Monte o tabuleiro, invente as peças e jogue do seu jeito.
            </Typography>
          </Box>
        </Box>
        <IconButton
          size="large"
          aria-label={mode === 'light' ? 'Ativar tema escuro' : 'Ativar tema claro'}
          onClick={toggleTheme}
        >
          {mode === 'light' ? <DarkModeOutlined /> : <LightModeOutlined />}
        </IconButton>
      </Toolbar>
    </AppBar>
  );
}
