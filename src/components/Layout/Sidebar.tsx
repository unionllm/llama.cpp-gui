import { useState } from 'react';
import {
  Box,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  IconButton,
  Divider,
  useTheme,
  keyframes,
  Avatar,
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Tooltip,
} from '@mui/material';
import ChatIcon from '@mui/icons-material/Chat';
import StorageIcon from '@mui/icons-material/Storage';
import DnsIcon from '@mui/icons-material/Dns';
import SettingsIcon from '@mui/icons-material/Settings';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import LogoutIcon from '@mui/icons-material/Logout';
import { useAppStore, type PageName } from '../../store/useAppStore';
import { useUserStore } from '../../store/useUserStore';
import { useI18n } from '../../i18n';
import { matrixStyles } from '../../theme';

const DRAWER_WIDTH = 260;
const DRAWER_COLLAPSED_WIDTH = 64;

const iconPulse = keyframes`
  0%, 100% { filter: drop-shadow(0 0 2px rgba(0,230,118,0.4)); }
  50% { filter: drop-shadow(0 0 6px rgba(0,230,118,0.8)) drop-shadow(0 0 12px rgba(0,230,118,0.4)); }
`;

const scanLine = keyframes`
  0% { transform: translateY(-100%); }
  100% { transform: translateY(300%); }
`;

const navItemDefs: { key: PageName; labelKey: string; icon: React.ReactElement }[] = [
  { key: 'chat', labelKey: 'nav.chat.full', icon: <ChatIcon /> },
  { key: 'server', labelKey: 'nav.server.full', icon: <DnsIcon /> },
  { key: 'models', labelKey: 'nav.models.full', icon: <StorageIcon /> },
  { key: 'settings', labelKey: 'nav.settings.full', icon: <SettingsIcon /> },
];

interface SidebarProps {
  open: boolean;
  onToggle: () => void;
}

export default function Sidebar({ open, onToggle }: SidebarProps) {
  const theme = useTheme();
  const t = useI18n((s) => s.t);
  const currentPage = useAppStore((s) => s.currentPage);
  const setCurrentPage = useAppStore((s) => s.setCurrentPage);
  const themeMode = useAppStore((s) => s.themeMode);
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);

  const { isLoggedIn, user, login, logout, loading, error } = useUserStore();
  const [loginOpen, setLoginOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const isMatrix = themeMode === 'matrix';

  const handleLogin = async () => {
    try {
      await login(email, password);
      setLoginOpen(false);
      setEmail('');
      setPassword('');
    } catch (e) {
      console.error('Login failed', e);
    }
  };

  const handleNavClick = (page: PageName) => {
    setCurrentPage(page);
  };

  return (
    <Box
      sx={{
        width: open ? DRAWER_WIDTH : DRAWER_COLLAPSED_WIDTH,
        flexShrink: 0,
        transition: theme.transitions.create('width', {
          easing: theme.transitions.easing.sharp,
          duration: theme.transitions.duration.enteringScreen,
        }),
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        borderRight: `1px solid ${theme.palette.divider}`,
        bgcolor: isMatrix
          ? 'rgba(5, 5, 5, 0.95)'
          : theme.palette.mode === 'dark'
          ? '#0a0a0a'
          : '#f5f5f5',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* 顶部折叠按钮 */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: open ? 'flex-end' : 'center',
          px: 1,
          py: 1,
          minHeight: 52,
        }}
      >
        <IconButton
          onClick={onToggle}
          size="small"
          sx={{
            color: isMatrix ? matrixStyles.greenDim : theme.palette.text.secondary,
            '&:hover': {
              color: isMatrix ? matrixStyles.green : theme.palette.text.primary,
              backgroundColor: isMatrix ? 'rgba(0, 230, 118, 0.08)' : theme.palette.action.hover,
            },
          }}
        >
          {open ? <ChevronLeftIcon /> : <ChevronRightIcon />}
        </IconButton>
      </Box>

      <Divider sx={{ borderColor: theme.palette.divider }} />

      {/* Logo / Title */}
      {open ? (
        <Box
          sx={{
            px: 2.5,
            py: 1.5,
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
          }}
        >
          <Box
            component="img"
            src="/logo.png"
            alt="UnioLLM"
            sx={{
              width: 28,
              height: 28,
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              filter: isMatrix ? `drop-shadow(0 0 6px ${matrixStyles.greenGlowStrong})` : 'none',
            }}
          />
          <Box>
            <Box
              sx={{
                fontSize: 15,
                fontWeight: 600,
                color: isMatrix ? matrixStyles.green : theme.palette.text.primary,
                lineHeight: 1.2,
                fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                textShadow: isMatrix ? `0 0 4px ${matrixStyles.greenGlowStrong}` : 'none',
              }}
            >
              UnioLLM
            </Box>
            <Box
              sx={{
                fontSize: 11,
                color: isMatrix ? matrixStyles.greenDim : theme.palette.text.disabled,
                lineHeight: 1.2,
                fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
              }}
            >
              {isMatrix ? 'v2.0.0 // LOCAL_LLM' : 'Local LLM Client'}
            </Box>
          </Box>
        </Box>
      ) : (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            py: 1.5,
          }}
        >
          <Box
            component="img"
            src="/logo.png"
            alt="UnioLLM"
            sx={{
              width: 28,
              height: 28,
              borderRadius: '6px',
              filter: isMatrix ? `drop-shadow(0 0 6px ${matrixStyles.greenGlowStrong})` : 'none',
            }}
          />
        </Box>
      )}

      {/* 导航列表 */}
      <List sx={{ flex: 1, pt: 1, px: 1 }}>
        {navItemDefs.map((item) => {
          const isSelected = currentPage === item.key;
          const isHovered = hoveredItem === item.key;

          return (
            <ListItem
              key={item.key}
              disablePadding
              sx={{ mb: 0.5 }}
              onMouseEnter={() => setHoveredItem(item.key)}
              onMouseLeave={() => setHoveredItem(null)}
            >
              <ListItemButton
                onClick={() => handleNavClick(item.key)}
                selected={isSelected}
                sx={{
                  borderRadius: isMatrix ? 1 : 2,
                  minHeight: 44,
                  justifyContent: open ? 'initial' : 'center',
                  px: open ? 1.5 : 0,
                  position: 'relative',
                  overflow: 'hidden',
                  bgcolor: isSelected
                    ? isMatrix
                      ? 'rgba(0, 230, 118, 0.1)'
                      : theme.palette.action.selected
                    : isHovered
                    ? isMatrix
                      ? 'rgba(0, 230, 118, 0.05)'
                      : theme.palette.action.hover
                    : 'transparent',
                  border: isSelected
                    ? isMatrix
                      ? `1px solid ${matrixStyles.borderHover}`
                      : '1px solid transparent'
                    : '1px solid transparent',
                  transition: 'all 150ms ease',
                  '&.Mui-selected': {
                    bgcolor: isMatrix
                      ? 'rgba(0, 230, 118, 0.1)'
                      : theme.palette.action.selected,
                    '&:hover': {
                      bgcolor: isMatrix
                        ? 'rgba(0, 230, 118, 0.15)'
                        : theme.palette.mode === 'dark'
                        ? 'rgba(13, 147, 115, 0.18)'
                        : 'rgba(13, 147, 115, 0.14)',
                    },
                  },
                  ...(isMatrix && isHovered && !isSelected && {
                    '&::after': {
                      content: '""',
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      height: '40%',
                      background: 'linear-gradient(180deg, rgba(0,230,118,0.06) 0%, transparent 100%)',
                      animation: `${scanLine} 1.2s linear infinite`,
                      pointerEvents: 'none',
                    },
                  }),
                }}
              >
                <ListItemIcon
                  sx={{
                    minWidth: 0,
                    mr: open ? 1.5 : 'auto',
                    justifyContent: 'center',
                    color: isSelected
                      ? isMatrix
                        ? matrixStyles.green
                        : theme.palette.primary.main
                      : isMatrix
                      ? matrixStyles.greenDim
                      : theme.palette.text.secondary,
                    transition: 'all 150ms ease',
                    ...(isMatrix && isSelected && {
                      filter: `drop-shadow(0 0 4px ${matrixStyles.green})`,
                      animation: `${iconPulse} 2.5s ease-in-out infinite`,
                    }),
                    ...(isHovered && !isSelected && {
                      color: isMatrix ? matrixStyles.green : theme.palette.text.primary,
                    }),
                  }}
                >
                  {item.icon}
                </ListItemIcon>
                {open && (
                  <ListItemText
                    primary={t(item.labelKey)}
                    sx={{
                      '& .MuiListItemText-primary': {
                        fontSize: isMatrix ? 13 : 14,
                        fontWeight: isSelected ? 600 : 500,
                        color: isSelected
                          ? isMatrix
                            ? matrixStyles.green
                            : theme.palette.primary.main
                          : isMatrix
                          ? matrixStyles.greenDim
                          : theme.palette.text.secondary,
                        fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                        transition: 'color 150ms ease',
                        ...(isMatrix && isSelected && {
                          textShadow: `0 0 6px ${matrixStyles.greenGlowStrong}`,
                        }),
                      },
                    }}
                  />
                )}
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>

      {/* 底部用户区域 */}
      <Box
        sx={{
          p: open ? 2 : 1.5,
          borderTop: `1px solid ${theme.palette.divider}`,
          transition: theme.transitions.create('padding', {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.enteringScreen,
          }),
        }}
      >
        {open ? (
          isLoggedIn && user ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Avatar
                sx={{
                  width: 32,
                  height: 32,
                  fontSize: 14,
                  bgcolor: isMatrix ? matrixStyles.green : theme.palette.primary.main,
                  color: isMatrix ? '#000' : theme.palette.primary.contrastText,
                  fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                }}
              >
                {user.email[0].toUpperCase()}
              </Avatar>
              <Box sx={{ flex: 1, overflow: 'hidden' }}>
                <Typography
                  variant="body2"
                  noWrap
                  sx={{
                    fontSize: 13,
                    color: isMatrix ? matrixStyles.green : theme.palette.text.primary,
                    fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                  }}
                >
                  {user.email}
                </Typography>
              </Box>
              <Tooltip title={t('auth.logout')}>
                <IconButton
                  size="small"
                  onClick={logout}
                  sx={{
                    color: isMatrix ? matrixStyles.greenDim : theme.palette.text.secondary,
                    '&:hover': {
                      color: isMatrix ? matrixStyles.green : theme.palette.error.main,
                      bgcolor: isMatrix ? 'rgba(0, 230, 118, 0.08)' : theme.palette.action.hover,
                    },
                  }}
                >
                  <LogoutIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
          ) : (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                cursor: 'pointer',
                borderRadius: 1,
                p: 0.5,
                '&:hover': {
                  bgcolor: isMatrix ? 'rgba(0, 230, 118, 0.05)' : theme.palette.action.hover,
                },
              }}
              onClick={() => setLoginOpen(true)}
            >
              <AccountCircleIcon
                sx={{
                  color: isMatrix ? matrixStyles.greenDim : theme.palette.text.disabled,
                  fontSize: 32,
                }}
              />
              <Typography
                variant="body2"
                sx={{
                  fontSize: 13,
                  color: isMatrix ? matrixStyles.greenDim : theme.palette.text.secondary,
                  fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                }}
              >
                {t('auth.notLoggedIn')}
              </Typography>
            </Box>
          )
        ) : (
          <Box sx={{ display: 'flex', justifyContent: 'center' }}>
            {isLoggedIn && user ? (
              <Tooltip title={user.email}>
                <Avatar
                  sx={{
                    width: 28,
                    height: 28,
                    fontSize: 12,
                    bgcolor: isMatrix ? matrixStyles.green : theme.palette.primary.main,
                    color: isMatrix ? '#000' : theme.palette.primary.contrastText,
                    fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                    cursor: 'pointer',
                  }}
                  onClick={logout}
                >
                  {user.email[0].toUpperCase()}
                </Avatar>
              </Tooltip>
            ) : (
              <Tooltip title={t('auth.login')}>
                <IconButton
                  size="small"
                  onClick={() => setLoginOpen(true)}
                  sx={{
                    color: isMatrix ? matrixStyles.greenDim : theme.palette.text.disabled,
                    '&:hover': {
                      color: isMatrix ? matrixStyles.green : theme.palette.text.primary,
                      bgcolor: isMatrix ? 'rgba(0, 230, 118, 0.08)' : theme.palette.action.hover,
                    },
                  }}
                >
                  <AccountCircleIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        )}
      </Box>

      {/* 登录 Dialog */}
      <Dialog
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        maxWidth="xs"
        fullWidth
        slotProps={{
          paper: {
            sx: isMatrix
              ? {
                  bgcolor: 'rgba(5, 5, 5, 0.98)',
                  border: `1px solid ${matrixStyles.borderHover}`,
                  boxShadow: `0 0 20px ${matrixStyles.greenGlow}`,
                }
              : undefined,
          },
        }}
      >
        <DialogTitle
          sx={{
            fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
            color: isMatrix ? matrixStyles.green : theme.palette.text.primary,
            ...(isMatrix && {
              textShadow: `0 0 6px ${matrixStyles.greenGlowStrong}`,
            }),
          }}
        >
          {t('auth.login')}
        </DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label={t('auth.email')}
            type="email"
            fullWidth
            variant="outlined"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            sx={
              isMatrix
                ? {
                    '& .MuiInputLabel-root': { color: matrixStyles.greenDim, fontFamily: matrixStyles.fontStack },
                    '& .MuiOutlinedInput-root': {
                      fontFamily: matrixStyles.fontStack,
                      '& fieldset': { borderColor: matrixStyles.borderHover },
                      '&:hover fieldset': { borderColor: matrixStyles.greenDim },
                      '&.Mui-focused fieldset': { borderColor: matrixStyles.green },
                    },
                  }
                : undefined
            }
          />
          <TextField
            margin="dense"
            label={t('auth.password')}
            type="password"
            fullWidth
            variant="outlined"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
            sx={
              isMatrix
                ? {
                    '& .MuiInputLabel-root': { color: matrixStyles.greenDim, fontFamily: matrixStyles.fontStack },
                    '& .MuiOutlinedInput-root': {
                      fontFamily: matrixStyles.fontStack,
                      '& fieldset': { borderColor: matrixStyles.borderHover },
                      '&:hover fieldset': { borderColor: matrixStyles.greenDim },
                      '&.Mui-focused fieldset': { borderColor: matrixStyles.green },
                    },
                  }
                : undefined
            }
          />
          {error && (
            <Typography
              color="error"
              variant="caption"
              sx={{ mt: 1, display: 'block' }}
            >
              {error}
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setLoginOpen(false)}
            sx={{
              fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
              color: isMatrix ? matrixStyles.greenDim : undefined,
            }}
          >
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleLogin}
            variant="contained"
            disabled={loading}
            sx={{
              fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
              ...(isMatrix && {
                bgcolor: matrixStyles.green,
                color: '#000',
                '&:hover': { bgcolor: 'rgba(0, 230, 118, 0.85)' },
              }),
            }}
          >
            {loading ? t('auth.loggingIn') : t('auth.login')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export { DRAWER_WIDTH, DRAWER_COLLAPSED_WIDTH };
