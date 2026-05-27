import { useEffect, useState, useCallback } from 'react';
import {
  Box,
  Grid,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  useTheme,
} from '@mui/material';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlined';
import SettingsIcon from '@mui/icons-material/Settings';
import { listen } from '@tauri-apps/api/event';
import ServerStatusBar from './ServerStatusBar';
import ServerConfigForm from './ServerConfigForm';
import GpuMonitor from './GpuMonitor';
import { SystemInfoCard, TokenStatsCard } from './SystemMonitor';
import ServerLogs from './ServerLogs';
import { useServerStore } from '../../store/useServerStore';
import { toGpuMonitorData, toSystemMonitorData } from '../../types/server';
import type { GpuMonitorDataRaw, SystemMonitorDataRaw } from '../../types/server';
import * as serverService from '../../services/server';
import { useAppStore } from '../../store/useAppStore';

// 错误类型分析
function classifyError(errorMsg: string): { title: string; suggestion: string } {
  const msg = errorMsg.toLowerCase();
  // 文件未找到（优先级最高）
  if (msg.includes('not found') || msg.includes('不存在') || msg.includes('no such file')) {
    return {
      title: '文件未找到',
      suggestion: '后端程序或模型文件未找到，请检查路径配置。可前往下载页面获取后端程序。',
    };
  }
  // 端口占用
  if (msg.includes('bind') || msg.includes('already in use') || (msg.includes('port') && msg.includes('address'))) {
    return {
      title: '端口占用',
      suggestion: '该端口已被占用，请更换端口或关闭占用该端口的进程，然后重新启动。',
    };
  }
  // 进程立即退出（通用 exit code 1，需在 GPU 判断之前）
  if (msg.includes('exited immediately') || msg.includes('exited with code')) {
    return {
      title: '进程异常退出',
      suggestion: '服务器启动后立即退出，可能原因：参数错误、缺少运行时依赖（CUDA DLL）或模型格式不兼容。请查看下方日志了解具体原因。',
    };
  }
  // GPU / 显存不足（只在明确的 OOM 错误时触发）
  if (msg.includes('out of memory') || msg.includes('oom') || msg.includes('cuda out') || msg.includes('alloc failed')) {
    return {
      title: 'GPU 显存不足',
      suggestion: 'GPU 显存不足，建议减少 GPU 层数（gpu_layers）或上下文长度，也可尝试使用 CPU 模式（gpu_layers=0）。',
    };
  }
  return {
    title: '启动失败',
    suggestion: errorMsg,
  };
}

export default function ServerControlPage() {
  const theme = useTheme();
  const setGpus = useServerStore((s) => s.setGpus);
  const setCudaVersion = useServerStore((s) => s.setCudaVersion);
  const addLog = useServerStore((s) => s.addLog);
  const setWatchdogEnabled = useServerStore((s) => s.setWatchdogEnabled);
  const refreshBackends = useServerStore((s) => s.refreshBackends);
  const refreshStatus = useServerStore((s) => s.refreshStatus);
  const setSystemMonitor = useServerStore((s) => s.setSystemMonitor);
  const setCurrentPage = useAppStore((s) => s.setCurrentPage);

  const [errorDialog, setErrorDialog] = useState<{ open: boolean; raw: string; title: string; suggestion: string }>({
    open: false,
    raw: '',
    title: '',
    suggestion: '',
  });

  const handleStartError = useCallback((err: unknown) => {
    const raw = err instanceof Error ? err.message : String(err);
    const { title, suggestion } = classifyError(raw);
    setErrorDialog({ open: true, raw, title, suggestion });
  }, []);

  const closeErrorDialog = useCallback(() => {
    setErrorDialog((prev) => ({ ...prev, open: false }));
  }, []);

  const goToSettings = useCallback(() => {
    closeErrorDialog();
    setCurrentPage('settings');
  }, [closeErrorDialog, setCurrentPage]);

  // 初始化 & 事件监听
  useEffect(() => {
    // 初始加载
    refreshStatus();
    refreshBackends();

    // 尝试启动 GPU 监控
    serverService.startGpuMonitor().catch(() => {});

    // 获取 watchdog 状态
    serverService.getWatchdogStatus().then(setWatchdogEnabled).catch(() => {});

    // Tauri 事件监听
    const unlisteners: Array<() => void> = [];

    const setup = async () => {
      // GPU 更新事件
      unlisteners.push(
        await listen<GpuMonitorDataRaw>('gpu-update', (event) => {
          const data = toGpuMonitorData(event.payload);
          setGpus(data.gpus);
          setCudaVersion(data.cudaVersion);
        })
      );

      // 系统监控事件
      unlisteners.push(
        await listen<SystemMonitorDataRaw>('system-update', (event) => {
          const data = toSystemMonitorData(event.payload);
          setSystemMonitor(data);
        })
      );

      // 服务器日志事件
      unlisteners.push(
        await listen<string>('server-log', (event) => {
          addLog(event.payload);
        })
      );

      // 服务器崩溃事件
      unlisteners.push(
        await listen<string>('server-crashed', (event) => {
          addLog(`[崩溃] ${event.payload}`);
          refreshStatus();
        })
      );

      // 看门狗事件
      unlisteners.push(
        await listen<string>('server-watchdog', (event) => {
          addLog(`[看门狗] ${event.payload}`);
        })
      );

      // 服务器状态变更事件
      unlisteners.push(
        await listen<unknown>('server-status-changed', () => {
          refreshStatus();
        })
      );
    };

    setup();

    return () => {
      unlisteners.forEach((unlisten) => unlisten());
      serverService.stopGpuMonitor().catch(() => {});
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 定时刷新运行时间
  useEffect(() => {
    const timer = setInterval(() => {
      refreshStatus();
    }, 5000);
    return () => clearInterval(timer);
  }, [refreshStatus]);

  return (
    <>
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        gap: 2,
        overflow: 'hidden',
      }}
    >
      {/* 顶部状态栏 */}
      <ServerStatusBar onStartError={handleStartError} />

      {/* 主内容区 */}
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          gap: 2,
          overflow: 'hidden',
          minHeight: 0,
        }}
      >
        {/* 左侧：配置面板 */}
        <Box
          sx={{
            width: '45%',
            minWidth: 320,
            maxWidth: 500,
            flexShrink: 0,
            overflow: 'auto',
          }}
        >
          <ServerConfigForm />
        </Box>

        {/* 右侧 */}
        <Box
          sx={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            overflow: 'hidden',
            minHeight: 0,
          }}
        >
          {/* 监控区域 */}
          <Box sx={{ flexShrink: 0 }}>
            <Grid container spacing={2}>
              {/* 第一行：Token 速度独占整行（高度减半） */}
              <Grid size={{ xs: 12 }}>
                <Box sx={{ height: 110 }}>
                  <TokenStatsCard />
                </Box>
              </Grid>
              {/* 第二行：系统监控 + GPU 监控并排等高 */}
              <Grid size={{ xs: 12, md: 6 }} sx={{ display: 'flex' }}>
                <Box sx={{ flex: 1 }}>
                  <SystemInfoCard />
                </Box>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }} sx={{ display: 'flex' }}>
                <Box sx={{ flex: 1 }}>
                  <GpuMonitor />
                </Box>
              </Grid>
            </Grid>
          </Box>

          {/* 日志面板 */}
          <Box sx={{ flex: 1, minHeight: 0 }}>
            <ServerLogs />
          </Box>
        </Box>
      </Box>
    </Box>

      {/* 启动错误 Dialog */}
      <Dialog
        open={errorDialog.open}
        onClose={closeErrorDialog}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            color: 'error.main',
            pb: 1.5,
          }}
        >
          <ErrorOutlineIcon sx={{ color: 'error.main' }} />
          {errorDialog.title}
        </DialogTitle>
        <DialogContent sx={{ pt: 2.5 }}>
          <Typography
            variant="body2"
            sx={{ color: 'text.primary', mb: 2, lineHeight: 1.8 }}
          >
            {errorDialog.suggestion}
          </Typography>
          {errorDialog.suggestion !== errorDialog.raw && (
            <Box
              sx={{
                bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)',
                border: `1px solid ${theme.palette.divider}`,
                borderRadius: 1,
                p: 1.5,
                mt: 1,
              }}
            >
              <Typography
                variant="caption"
                sx={{ color: 'text.disabled', display: 'block', mb: 0.5 }}
              >
                原始错误信息
              </Typography>
              <Typography
                variant="caption"
                sx={{ color: 'text.secondary', fontFamily: 'monospace', wordBreak: 'break-all' }}
              >
                {errorDialog.raw}
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ pt: 1.5, gap: 1 }}>
          <Button
            onClick={goToSettings}
            startIcon={<SettingsIcon />}
            variant="outlined"
            size="small"
          >
            前往设置
          </Button>
          <Button
            onClick={closeErrorDialog}
            variant="text"
            size="small"
          >
            关闭
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
