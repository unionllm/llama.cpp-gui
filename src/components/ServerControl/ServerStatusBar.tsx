import { useState, useEffect } from 'react';
import {
  Box, Button, ButtonGroup, Typography, useTheme, keyframes,
  Dialog, DialogTitle, DialogContent, DialogActions, IconButton,
  Table, TableBody, TableRow, TableCell, CircularProgress, Alert,
  Switch, Tooltip,
} from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopIcon from '@mui/icons-material/Stop';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import CloseIcon from '@mui/icons-material/Close';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import PetsIcon from '@mui/icons-material/Pets';
import { useServerStore } from '../../store/useServerStore';
import { useI18n } from '../../i18n';
import { getRunningModelInfo, getWatchdogStatus, setWatchdog, type RunningModelInfo } from '../../services/server';

// 呼吸灯动画
const breathe = keyframes`
  0%, 100% { box-shadow: 0 0 4px currentColor; opacity: 0.8; }
  50% { box-shadow: 0 0 12px currentColor; opacity: 1; }
`;

function formatUptime(seconds: number, t: (key: string) => string): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}${t('server.hours')}${m}${t('server.minutes')}${s}${t('server.seconds')}`;
  if (m > 0) return `${m}${t('server.minutes')}${s}${t('server.seconds')}`;
  return `${s}${t('server.seconds')}`;
}

export default function ServerStatusBar({ onStartError }: { onStartError?: (err: unknown) => void }) {
  const theme = useTheme();
  const t = useI18n((s) => s.t);
  const status = useServerStore((s) => s.status);
  const config = useServerStore((s) => s.config);
  const loading = useServerStore((s) => s.loading);
  const tokenStats = useServerStore((s) => s.tokenStats);
  const startServer = useServerStore((s) => s.startServer);
  const stopServer = useServerStore((s) => s.stopServer);
  const restartServer = useServerStore((s) => s.restartServer);

  const [infoOpen, setInfoOpen] = useState(false);
  const [modelInfo, setModelInfo] = useState<RunningModelInfo | null>(null);
  const [infoLoading, setInfoLoading] = useState(false);
  const [infoError, setInfoError] = useState<string | null>(null);
  const [watchdogEnabled, setWatchdogEnabled] = useState(false);

  // 初始化时获取看门狗状态
  useEffect(() => {
    getWatchdogStatus().then(setWatchdogEnabled).catch((e) => {
      console.error('Failed to get watchdog status', e);
    });
  }, []);

  const handleWatchdogToggle = async (enabled: boolean) => {
    try {
      await setWatchdog(enabled);
      setWatchdogEnabled(enabled);
    } catch (e) {
      console.error('Failed to toggle watchdog', e);
    }
  };

  const handleStart = async () => {
    try {
      await startServer();
    } catch (e) {
      onStartError?.(e);
    }
  };

  const handleRestart = async () => {
    try {
      await restartServer();
    } catch (e) {
      onStartError?.(e);
    }
  };

  const handleModelClick = async () => {
    if (!status.running) return;
    setInfoOpen(true);
    setInfoLoading(true);
    setInfoError(null);
    setModelInfo(null);
    try {
      const info = await getRunningModelInfo(config.host, config.port);
      setModelInfo(info);
    } catch (e) {
      setInfoError(e instanceof Error ? e.message : String(e));
    } finally {
      setInfoLoading(false);
    }
  };

  const handleInfoClose = () => {
    setInfoOpen(false);
  };

  const indicatorColor = status.running
    ? theme.palette.success.main
    : theme.palette.grey[500];

  return (
    <>
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 3,
        p: 2,
        borderRadius: 2,
        bgcolor: theme.palette.background.paper,
        border: `1px solid ${theme.palette.divider}`,
      }}
    >
      {/* 状态指示灯 */}
      <Box
        sx={{
          width: 20,
          height: 20,
          borderRadius: '50%',
          bgcolor: indicatorColor,
          color: indicatorColor,
          flexShrink: 0,
          animation: status.running ? `${breathe} 2s ease-in-out infinite` : 'none',
        }}
      />

      {/* 服务器信息 */}
      <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Box>
          <Typography variant="caption" color="text.secondary">
            {t('server.model')}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Typography
              variant="body2"
              sx={{
                fontWeight: 600,
                cursor: status.running ? 'pointer' : 'default',
                color: status.running ? 'primary.main' : 'text.primary',
                '&:hover': status.running ? {
                  textDecoration: 'underline',
                  opacity: 0.85,
                } : {},
              }}
              noWrap
              onClick={handleModelClick}
            >
              {status.modelName || t('server.notLoaded')}
            </Typography>
            {status.running && (
              <IconButton size="small" onClick={handleModelClick} sx={{ p: 0.25 }}>
                <InfoOutlinedIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
              </IconButton>
            )}
          </Box>
        </Box>

        <Box>
          <Typography variant="caption" color="text.secondary">
            {t('server.uptime')}
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            {status.running ? formatUptime(status.uptimeSeconds, t) : '--'}
          </Typography>
        </Box>

        <Box>
          <Typography variant="caption" color="text.secondary">
            {t('server.apiAddress')}
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 500, fontFamily: 'monospace', fontSize: 13 }}>
            http://{config.host}:{config.port}
          </Typography>
        </Box>

        {status.pid !== null && (
          <Box
            sx={{
              '@media (max-width: 999px)': { display: 'none' },
            }}
          >
            <Typography variant="caption" color="text.secondary">
              {t('server.pid')}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 500 }}>
              {status.pid}
            </Typography>
          </Box>
        )}

        {tokenStats.currentSpeed > 0 && (
          <Box
            sx={{
              '@media (max-width: 999px)': { display: 'none' },
            }}
          >
            <Typography variant="caption" color="text.secondary">
              {t('server.tokPerSec')}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 500, fontFamily: 'monospace' }}>
              {tokenStats.currentSpeed.toFixed(1)}
            </Typography>
          </Box>
        )}
      </Box>

      {/* 看门狗开关 */}
      <Tooltip title={watchdogEnabled ? t('server.watchdogEnabled') : t('server.watchdogDisabled')}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
          <PetsIcon fontSize="small" color={watchdogEnabled ? 'primary' : 'disabled'} />
          <Switch
            size="small"
            checked={watchdogEnabled}
            onChange={(e) => handleWatchdogToggle(e.target.checked)}
          />
        </Box>
      </Tooltip>
      
      {/* 控制按钮 */}
      <ButtonGroup variant="contained" size="small" sx={{ flexShrink: 0 }}>
        <Button
          color="success"
          startIcon={<PlayArrowIcon />}
          onClick={handleStart}
          disabled={status.running || loading}
        >
          {t('server.startShort')}
        </Button>
        <Button
          color="error"
          startIcon={<StopIcon />}
          onClick={stopServer}
          disabled={!status.running || loading}
        >
          {t('server.stopShort')}
        </Button>
        <Button
          color="warning"
          startIcon={<RestartAltIcon />}
          onClick={handleRestart}
          disabled={!status.running || loading}
        >
          {t('server.restartShort')}
        </Button>
      </ButtonGroup>
    </Box>

    {/* 模型信息对话框 */}
    <Dialog
      open={infoOpen}
      onClose={handleInfoClose}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
        <Typography variant="h6" component="span">
          {t('server.modelInfo')}
        </Typography>
        <IconButton size="small" onClick={handleInfoClose}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ p: 0 }}>
        {infoLoading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={32} />
          </Box>
        )}
        {infoError && (
          <Alert severity="error" sx={{ m: 2 }}>
            {infoError}
          </Alert>
        )}
        {modelInfo && !infoLoading && (
          <Table size="small">
            <TableBody>
              {([
                { key: 'model', label: t('server.modelLabel'), value: modelInfo.model || 'N/A', mono: false as const },
                { key: 'filePath', label: t('server.filePathLabel'), value: modelInfo.filePath || 'N/A', mono: true as const },
                { key: 'contextSize', label: t('server.contextSizeLabel'), value: modelInfo.contextSize != null ? `${modelInfo.contextSize.toLocaleString()} tokens` : 'N/A', mono: false as const },
                { key: 'trainingContext', label: t('server.trainingContextLabel'), value: modelInfo.trainingContext != null ? `${modelInfo.trainingContext.toLocaleString()} tokens` : 'N/A', mono: false as const },
                { key: 'modelSize', label: t('server.modelSizeLabel'), value: modelInfo.modelSize ?? 'N/A', mono: false as const },
                { key: 'parameters', label: t('server.parametersLabel'), value: modelInfo.parameters ?? 'N/A', mono: false as const },
                { key: 'embeddingSize', label: t('server.embeddingSizeLabel'), value: modelInfo.embeddingSize != null ? String(modelInfo.embeddingSize) : 'N/A', mono: false as const },
                { key: 'vocabularySize', label: t('server.vocabularySizeLabel'), value: modelInfo.vocabularySize != null ? String(modelInfo.vocabularySize) : 'N/A', mono: false as const },
                { key: 'vocabularyType', label: t('server.vocabularyTypeLabel'), value: modelInfo.vocabularyType ?? 'N/A', mono: false as const },
                { key: 'parallelSlots', label: t('server.parallelSlotsLabel'), value: modelInfo.parallelSlots != null ? String(modelInfo.parallelSlots) : 'N/A', mono: false as const },
                { key: 'buildInfo', label: t('server.buildInfoLabel'), value: modelInfo.buildInfo ?? 'N/A', mono: true as const },
              ] as const).map(({ label, value, mono }) => (
                <TableRow key={label} hover>
                  <TableCell
                    sx={{
                      fontWeight: 600,
                      width: '40%',
                      color: 'text.secondary',
                      fontSize: 13,
                      borderBottom: `1px solid`,
                      borderColor: 'divider',
                      py: 1,
                    }}
                  >
                    {label}
                  </TableCell>
                  <TableCell
                    sx={{
                      fontSize: 13,
                      wordBreak: 'break-all',
                      borderBottom: `1px solid`,
                      borderColor: 'divider',
                      py: 1,
                      fontFamily: mono ? 'monospace' : 'inherit',
                    }}
                  >
                    {value}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 2, py: 1 }}>
        <Button size="small" onClick={handleInfoClose}>
          {t('server.close')}
        </Button>
      </DialogActions>
    </Dialog>
  </>);
}
