import { useEffect, useState } from 'react';
import {
  Box,
  useTheme,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
  IconButton,
  Snackbar,
  Alert,
  AlertTitle,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { invoke } from '@tauri-apps/api/core';
import Sidebar from './Sidebar';
import Header from './Header';
import { useAppStore, type PageName } from '../../store/useAppStore';
import { useServerStore } from '../../store/useServerStore';
import type { ServerStatus } from '../../types/server';
import ChatPage from '../Chat/ChatPage';
import ServerControlPage from '../ServerControl/ServerControlPage';
import ModelManagerPage from '../ModelManager/ModelManagerPage';
import SettingsPage from '../Settings/SettingsPage';
import { useI18n } from '../../i18n';
import { checkForUpdates, type VersionInfo } from '../../services/updater';

const pageComponents: Record<PageName, React.ReactElement> = {
  chat: <ChatPage />,
  server: <ServerControlPage />,
  models: <ModelManagerPage />,
  settings: <SettingsPage />,
};

// 模块级标志，避免 onCloseRequested 循环触发
let isExiting = false;

export default function AppLayout() {
  const theme = useTheme();
  const sidebarOpen = useAppStore((s) => s.sidebarOpen);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const currentPage = useAppStore((s) => s.currentPage);
  const exitDialogOpen = useAppStore((s) => s.exitDialogOpen);
  const setExitDialogOpen = useAppStore((s) => s.setExitDialogOpen);
  const [updateInfo, setUpdateInfo] = useState<VersionInfo | null>(null);
  const [showUpdateSnackbar, setShowUpdateSnackbar] = useState(false);
  const t = useI18n((s) => s.t);

  useEffect(() => {
    const appWindow = getCurrentWindow();
    let unlistenFn: (() => void) | null = null;

    appWindow
      .onCloseRequested((event) => {
        // 正在退出流程中，允许关闭
        if (isExiting) return;
        // 从 store 直接读取缓存状态，避免在 close 期间执行 IPC 调用（会挂起）
        const status = useServerStore.getState().status;
        if (status.running) {
          event.preventDefault();
          setExitDialogOpen(true);
          return;
        }
        // Server not running → 直接通过 Rust 退出进程，避免依赖 Tauri 窗口关闭行为
        isExiting = true;
        invoke('exit_app').catch((e) => console.error('exit_app failed', e));
      })
      .then((fn) => {
        unlistenFn = fn;
      });

    return () => {
      if (unlistenFn) unlistenFn();
    };
  }, []);

  // 应用启动时检测已运行的服务器
  useEffect(() => {
    const detectServer = async () => {
      try {
        const config = useServerStore.getState().config;
        const status = await invoke<ServerStatus | null>('detect_running_server_cmd', { port: config.port });
        if (status) {
          useServerStore.getState().setStatus(status);
          await invoke('start_gpu_monitor');
        }
      } catch (e) {
        console.error('检测运行中的服务器失败', e);
      }
    };
    detectServer();
  }, []);

  // 延迟 3 秒后检查更新（避免影响启动速度）
  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const info = await checkForUpdates();
        if (info.hasUpdate) {
          setUpdateInfo(info);
          setShowUpdateSnackbar(true);
        }
      } catch (e) {
        console.error('检查更新失败', e);
      }
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  const handleStopAndExit = async () => {
    setExitDialogOpen(false);
    isExiting = true;
    try {
      await invoke('stop_server');
    } catch (e) {
      console.error('stop_server failed during exit', e);
    }
    try {
      await invoke('exit_app');
    } catch (e) {
      console.error('exit_app failed, falling back to window.close()', e);
      const appWindow = getCurrentWindow();
      await appWindow.close();
    }
  };

  const handleKeepRunning = async () => {
    setExitDialogOpen(false);
    isExiting = true;
    try {
      await invoke('exit_app');
    } catch (e) {
      console.error('exit_app failed, falling back to window.close()', e);
      const appWindow = getCurrentWindow();
      await appWindow.close();
    }
  };

  const handleCancelExit = () => {
    setExitDialogOpen(false);
  };

  return (
    <Box
      sx={{
        display: 'flex',
        height: '100vh',
        width: '100vw',
        overflow: 'hidden',
        bgcolor: theme.palette.background.default,
        position: 'relative',
      }}
    >
      {/* 侧边栏 */}
      <Box sx={{ position: 'relative', zIndex: 1 }}>
        <Sidebar open={sidebarOpen} onToggle={toggleSidebar} />
      </Box>

      {/* 主内容区 */}
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          position: 'relative',
          zIndex: 1,
        }}
      >
        {/* 顶部栏 */}
        <Header />

        {/* 页面内容 */}
        <Box
          sx={{
            flex: 1,
            overflow: 'hidden',
            ...(currentPage === 'chat' || currentPage === 'models' ? { p: 0 } : { p: 2 }),
          }}
        >
          {pageComponents[currentPage]}
        </Box>
      </Box>

      {/* 退出确认对话框 */}
      <Dialog
        open={exitDialogOpen}
        slotProps={{
          paper: {
            sx: {
              bgcolor: theme.palette.background.paper,
              border: `1px solid ${theme.palette.divider}`,
              boxShadow: theme.palette.mode === 'dark'
                ? '0 24px 48px rgba(0,0,0,0.5)'
                : '0 24px 48px rgba(0,0,0,0.15)',
            },
          },
        }}
      >
        <DialogTitle
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            color: theme.palette.text.primary,
            borderBottom: `1px solid ${theme.palette.divider}`,
            pb: 1.5,
            fontSize: '1rem',
            fontWeight: 600,
          }}
        >
          {t('exit.serverRunning')}
          <IconButton
            onClick={handleCancelExit}
            size="small"
            sx={{ color: 'text.secondary' }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: 2.5 }}>
          <DialogContentText
            sx={{
              color: theme.palette.text.secondary,
              fontSize: '0.875rem',
              lineHeight: 1.7,
            }}
          >
            {t('exit.serverRunningDesc')}
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ borderTop: `1px solid ${theme.palette.divider}`, px: 3, pb: 2, pt: 1.5, gap: 1 }}>
          <Button
            onClick={handleKeepRunning}
            variant="outlined"
            size="small"
          >
            {t('exit.keepRunning')}
          </Button>
          <Button
            onClick={handleStopAndExit}
            variant="contained"
            color="error"
            size="small"
          >
            {t('exit.stopAndExit')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* 更新提示 Snackbar */}
      <Snackbar
        open={showUpdateSnackbar}
        autoHideDuration={8000}
        onClose={() => setShowUpdateSnackbar(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity="info"
          onClose={() => setShowUpdateSnackbar(false)}
          variant="filled"
          action={
            updateInfo?.downloadUrl ? (
              <Button
                size="small"
                color="inherit"
                href={updateInfo.downloadUrl}
                target="_blank"
                rel="noopener"
              >
                {t('updater.goDownload')}
              </Button>
            ) : undefined
          }
        >
          <AlertTitle>{t('updater.foundNew')}</AlertTitle>
          {t('updater.newVersion')} {updateInfo?.latestVersion}
        </Alert>
      </Snackbar>
    </Box>
  );
}
