import { Box, Typography, IconButton, Tooltip, useTheme, keyframes } from '@mui/material';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import TranslateIcon from '@mui/icons-material/Translate';
import TerminalIcon from '@mui/icons-material/Terminal';
import { useAppStore } from '../../store/useAppStore';
import { useI18n } from '../../i18n';
import { matrixStyles } from '../../theme';

const blinkCursor = keyframes`
  0%, 50% { opacity: 1; }
  51%, 100% { opacity: 0; }
`;

export default function Header() {
  const theme = useTheme();
  const themeMode = useAppStore((s) => s.themeMode);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const t = useI18n((s) => s.t);
  const locale = useI18n((s) => s.locale);
  const setLocale = useI18n((s) => s.setLocale);

  const isMatrix = themeMode === 'matrix';

  const handleToggleLocale = () => {
    setLocale(locale === 'zh-CN' ? 'en' : 'zh-CN');
  };

  const themeIcon = () => {
    if (themeMode === 'matrix') return <TerminalIcon fontSize="small" />;
    if (themeMode === 'dark') return <LightModeIcon fontSize="small" />;
    return <DarkModeIcon fontSize="small" />;
  };

  const themeTooltip = () => {
    if (themeMode === 'matrix') return t('theme.switchToLight');
    if (themeMode === 'dark') return t('theme.switchToLight');
    return t('theme.switchToDark');
  };

  return (
    <Box
      sx={{
        height: 48,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        px: 2,
        borderBottom: `1px solid ${theme.palette.divider}`,
        bgcolor: isMatrix
          ? 'rgba(5, 5, 5, 0.9)'
          : theme.palette.mode === 'dark'
          ? 'rgba(15,15,15,0.85)'
          : 'rgba(255,255,255,0.85)',
        backdropFilter: 'blur(12px)',
        userSelect: 'none',
      }}
    >
      {/* 左侧标题 */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box
          component="img"
          src="/logo.png"
          alt="UnioLLM"
          sx={{
            width: 22,
            height: 22,
            borderRadius: '4px',
            filter: isMatrix ? `drop-shadow(0 0 4px ${matrixStyles.greenGlowStrong})` : 'none',
          }}
        />
        {isMatrix ? (
          <Typography
            variant="body1"
            sx={{
              fontWeight: 700,
              fontSize: 15,
              color: matrixStyles.green,
              fontFamily: matrixStyles.fontStack,
              textShadow: `0 0 6px ${matrixStyles.greenGlowStrong}`,
              letterSpacing: 1,
            }}
          >
            {'> UnioLLM'}
            <Box
              component="span"
              sx={{
                display: 'inline-block',
                width: 8,
                height: 16,
                bgcolor: matrixStyles.green,
                ml: 0.5,
                verticalAlign: 'text-bottom',
                animation: `${blinkCursor} 1s step-end infinite`,
                boxShadow: `0 0 4px ${matrixStyles.green}`,
              }}
            />
          </Typography>
        ) : (
          <Typography
            variant="body1"
            sx={{
              fontWeight: 600,
              fontSize: 15,
              color: theme.palette.text.primary,
              letterSpacing: '-0.01em',
            }}
          >
            UnioLLM
          </Typography>
        )}
      </Box>

      {/* 右侧操作区 */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        {/* 语言切换按钮 */}
        <Tooltip title={t('lang.switch')}>
          <IconButton onClick={handleToggleLocale} size="small" sx={{ borderRadius: 2 }}>
            <Box
              component="span"
              sx={{
                fontSize: 12,
                fontWeight: 600,
                lineHeight: 1,
                display: 'flex',
                alignItems: 'center',
                gap: 0.25,
                color: theme.palette.text.secondary,
                '&:hover': { color: theme.palette.text.primary },
              }}
            >
              <TranslateIcon sx={{ fontSize: 16 }} />
              {locale === 'zh-CN' ? 'EN' : '中'}
            </Box>
          </IconButton>
        </Tooltip>

        {/* 主题切换 */}
        <Tooltip title={themeTooltip()}>
          <IconButton
            onClick={toggleTheme}
            size="small"
            sx={{
              borderRadius: 2,
              color: isMatrix ? matrixStyles.greenDim : theme.palette.text.secondary,
              '&:hover': {
                color: isMatrix ? matrixStyles.green : theme.palette.text.primary,
                backgroundColor: isMatrix ? 'rgba(0, 230, 118, 0.08)' : undefined,
              },
            }}
          >
            {themeIcon()}
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
}
