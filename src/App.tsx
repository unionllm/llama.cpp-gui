import { CssBaseline, ThemeProvider, GlobalStyles, Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography } from '@mui/material';
import { lightTheme, darkTheme, matrixTheme, matrixStyles } from './theme';
import { useAppStore } from './store/useAppStore';
import { useServerStore } from './store/useServerStore';
import { useUserStore } from './store/useUserStore';
import AppLayout from './components/Layout/AppLayout';
import EnvironmentCheck from './components/Setup/EnvironmentCheck';
import MatrixRain from './components/Effects/MatrixRain';
import { useState, useMemo, useEffect } from 'react';
import { listen } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';
import KeyboardShortcuts from './components/Layout/KeyboardShortcuts';
import { useI18n } from './i18n';
import type { AppSettings } from './types/settings';

export default function App() {
  const themeMode = useAppStore((s) => s.themeMode);
  const shortcutsDialogOpen = useAppStore((s) => s.shortcutsDialogOpen);
  const setShortcutsDialogOpen = useAppStore((s) => s.setShortcutsDialogOpen);
  const t = useI18n((s) => s.t);
  const { startServer, stopServer, restartServer } = useServerStore();
  const restoreSession = useUserStore((s) => s.restoreSession);
  const [showSetup, setShowSetup] = useState(() => {
    return localStorage.getItem('env_checked') !== 'true';
  });

  // Restore user session on mount
  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  // Load global settings from Rust on startup and sync to store
  useEffect(() => {
    invoke<AppSettings>('get_settings')
      .then((s) => {
        useAppStore.getState().setDisplaySettings({
          showThinking: s.showThinking,
          expandThinking: s.expandThinking,
          showRawOutput: s.showRawOutput,
          showVerboseLogs: s.showVerboseLogs,
        });
        // Sync tray menu language
        invoke('update_tray_menu', { lang: s.language || 'zh-CN' }).catch(() => {});
      })
      .catch(() => {
        // Rust command not available, keep defaults
      });
  }, []);

  // Listen for tray menu actions from Rust
  useEffect(() => {
    const unlistenTray = listen<string>('tray-action', (event) => {
      switch (event.payload) {
        case 'start':
          startServer().catch(() => {});
          break;
        case 'stop':
          stopServer().catch(() => {});
          break;
        case 'restart':
          restartServer().catch(() => {});
          break;
        case 'quit':
          useAppStore.getState().setExitDialogOpen(true);
          break;
      }
    });

    return () => {
      unlistenTray.then((fn) => fn());
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isMatrix = themeMode === 'matrix';

  const theme = useMemo(() => {
    switch (themeMode) {
      case 'light':
        return lightTheme;
      case 'matrix':
        return matrixTheme;
      case 'dark':
      default:
        return darkTheme;
    }
  }, [themeMode]);

  // Matrix global scanline effect (very subtle, does not interfere with content)
  const matrixGlobalStyles = isMatrix ? (
    <GlobalStyles
      styles={{
        '.matrix-scanlines::after': {
          content: '""',
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          pointerEvents: 'none',
          background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0, 230, 118, 0.015) 2px, rgba(0, 230, 118, 0.015) 4px)',
          zIndex: 9998,
        },
        '.glow-text': {
          textShadow: `0 0 4px ${matrixStyles.greenGlowStrong}`,
        },
        '@keyframes blink-cursor': {
          '0%, 50%': { opacity: 1 },
          '51%, 100%': { opacity: 0 },
        },
        '*': {
          scrollbarWidth: 'thin',
          scrollbarColor: `${matrixStyles.greenDark} ${matrixStyles.bg}`,
        },
        '*::-webkit-scrollbar': {
          width: '6px',
          height: '6px',
        },
        '*::-webkit-scrollbar-track': {
          background: matrixStyles.bg,
        },
        '*::-webkit-scrollbar-thumb': {
          background: matrixStyles.greenDark,
          borderRadius: '3px',
        },
        '*::-webkit-scrollbar-thumb:hover': {
          background: matrixStyles.greenDim,
        },
      }}
    />
  ) : null;

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {matrixGlobalStyles}
      <AppLayout />
      <EnvironmentCheck
        open={showSetup}
        onClose={() => setShowSetup(false)}
      />
      {isMatrix && <MatrixRain opacity={0.08} speed={0.6} />}
      <KeyboardShortcuts />
      {/* Keyboard shortcuts dialog */}
      <Dialog open={shortcutsDialogOpen} onClose={() => setShortcutsDialogOpen(false)}>
        <DialogTitle>{t('shortcuts.title')}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 400 }}>
            {[
              { key: 'Ctrl + /', desc: t('shortcuts.showHelp') },
              { key: 'Ctrl + Enter', desc: t('shortcuts.sendMessage') },
              { key: 'Ctrl + Shift + Enter', desc: t('shortcuts.newLine') },
              { key: 'Ctrl + K', desc: t('shortcuts.clearChat') },
              { key: 'Ctrl + D', desc: t('shortcuts.toggleTheme') },
              { key: 'Ctrl + \\', desc: t('shortcuts.toggleSidebar') },
              { key: 'Ctrl + Shift + Q', desc: t('shortcuts.quitApp') },
            ].map((item) => (
              <Box key={item.key} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                  {item.key}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {item.desc}
                </Typography>
              </Box>
            ))}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShortcutsDialogOpen(false)}>{t('shortcuts.close')}</Button>
        </DialogActions>
      </Dialog>
    </ThemeProvider>
  );
}
