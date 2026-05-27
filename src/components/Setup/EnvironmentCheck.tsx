import { useState, useEffect, useCallback } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  CircularProgress,
  LinearProgress,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Chip,
  Alert,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningIcon from '@mui/icons-material/Warning';
import ErrorIcon from '@mui/icons-material/Error';
import DownloadIcon from '@mui/icons-material/Download';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { useI18n } from '../../i18n';
import { getSettings } from '../../services/settings';

// ── Types ──────────────────────────────────────────────────────────

interface EnvironmentStatus {
  has_nvidia_gpu: boolean;
  nvidia_driver_version: string | null;
  cuda_available: boolean;
  llama_cpp_found: boolean;
  llama_cpp_path: string | null;
  llama_cpp_version: string | null;
  recommended_backend: string;
}

interface GithubAsset {
  name: string;
  size: number;
  browser_download_url: string;
}

interface GithubRelease {
  tag_name: string;
  name: string;
  published_at: string;
  assets: GithubAsset[];
}

interface DownloadProgress {
  downloaded_bytes: number;
  total_bytes: number;
  progress_percent: number;
}

type SetupStep = 'checking' | 'result' | 'selecting' | 'downloading' | 'done' | 'error';

// ── Component ──────────────────────────────────────────────────────

interface EnvironmentCheckProps {
  open: boolean;
  onClose: () => void;
}

export default function EnvironmentCheck({ open, onClose }: EnvironmentCheckProps) {
  const t = useI18n((s) => s.t);
  const [step, setStep] = useState<SetupStep>('checking');
  const [envStatus, setEnvStatus] = useState<EnvironmentStatus | null>(null);
  const [release, setRelease] = useState<GithubRelease | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<GithubAsset | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<DownloadProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Run environment check when dialog opens
  useEffect(() => {
    if (!open) return;
    setStep('checking');
    setEnvStatus(null);
    setRelease(null);
    setSelectedAsset(null);
    setDownloadProgress(null);
    setErrorMsg('');

    (async () => {
      try {
        const settings = await getSettings();
        const status = await invoke<EnvironmentStatus>('check_environment', {
          backends_dir: settings.backendsDir || '',
        });
        setEnvStatus(status);
        setStep('result');
      } catch (e) {
        setErrorMsg(String(e));
        setStep('error');
      }
    })();
  }, [open]);

  // Listen for download progress
  useEffect(() => {
    let unlisten: (() => void) | null = null;

    (async () => {
      unlisten = await listen<DownloadProgress>('llama-download-progress', (event) => {
        setDownloadProgress(event.payload);
      });
    })();

    return () => {
      unlisten?.();
    };
  }, []);

  const handleFetchRelease = useCallback(async () => {
    setStep('selecting');
    setErrorMsg('');
    try {
      const rel = await invoke<GithubRelease>('get_latest_llama_release');
      setRelease(rel);

      // Auto-select recommended asset based on environment
      if (envStatus && rel.assets.length > 0) {
        const recommended = selectRecommendedAsset(rel.assets, envStatus.recommended_backend);
        if (recommended) setSelectedAsset(recommended);
      }
    } catch (e) {
      setErrorMsg(String(e));
      setStep('result');
    }
  }, [envStatus]);

  const handleDownload = useCallback(async () => {
    if (!selectedAsset) return;
    setStep('downloading');
    setDownloadProgress(null);
    setErrorMsg('');

    try {
      const settings = await getSettings();
      await invoke<string>('download_llama_cpp', {
        url: selectedAsset.browser_download_url,
        target_dir: settings.backendsDir,
      });
      console.log('Runtime downloaded successfully');

      // Re-check environment
      const status = await invoke<EnvironmentStatus>('check_environment', {
        backends_dir: settings.backendsDir || '',
      });
      setEnvStatus(status);
      setStep('done');
    } catch (e) {
      setErrorMsg(String(e));
      setStep('selecting');
    }
  }, [selectedAsset]);

  const handleSkip = useCallback(() => {
    localStorage.setItem('env_checked', 'true');
    onClose();
  }, [onClose]);

  const handleFinish = useCallback(() => {
    localStorage.setItem('env_checked', 'true');
    onClose();
  }, [onClose]);

  const isAllReady = envStatus?.llama_cpp_found;

  return (
    <Dialog open={open} maxWidth="sm" fullWidth>
      <DialogTitle>{t('env.check.title')}</DialogTitle>
      <DialogContent>
        {step === 'checking' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 4 }}>
            <CircularProgress size={48} sx={{ mb: 2 }} />
            <Typography>{t('env.check.checking')}</Typography>
          </Box>
        )}

        {step === 'result' && envStatus && (
          <Box>
            <Typography variant="h6" gutterBottom>{t('env.check.result')}</Typography>
            <List dense>
              <ListItem>
                <ListItemIcon sx={{ minWidth: 36 }}>
                  {envStatus.has_nvidia_gpu ? (
                    <CheckCircleIcon color="success" fontSize="small" />
                  ) : (
                    <WarningIcon color="warning" fontSize="small" />
                  )}
                </ListItemIcon>
                <ListItemText
                  primary={envStatus.has_nvidia_gpu ? t('env.check.nvidia.detected') : t('env.check.nvidia.notDetected')}
                  secondary={envStatus.nvidia_driver_version
                    ? `${t('env.check.nvidia.driver')} ${envStatus.nvidia_driver_version}`
                    : undefined
                  }
                />
              </ListItem>

              <ListItem>
                <ListItemIcon sx={{ minWidth: 36 }}>
                  {envStatus.cuda_available ? (
                    <CheckCircleIcon color="success" fontSize="small" />
                  ) : (
                    <WarningIcon color="warning" fontSize="small" />
                  )}
                </ListItemIcon>
                <ListItemText
                  primary={envStatus.cuda_available ? t('env.check.cuda.available') : t('env.check.cuda.unavailable')}
                />
              </ListItem>

              <ListItem>
                <ListItemIcon sx={{ minWidth: 36 }}>
                  {envStatus.llama_cpp_found ? (
                    <CheckCircleIcon color="success" fontSize="small" />
                  ) : (
                    <ErrorIcon color="error" fontSize="small" />
                  )}
                </ListItemIcon>
                <ListItemText
                  primary={envStatus.llama_cpp_found ? t('env.check.llama.found') : t('env.check.llama.notFound')}
                  secondary={envStatus.llama_cpp_path || t('env.check.llama.needDownload')}
                />
              </ListItem>
            </List>

            <Box sx={{ mt: 2, display: 'flex', gap: 1, alignItems: 'center' }}>
              <Typography variant="body2" color="text.secondary">{t('env.check.recommended')}:</Typography>
              <Chip
                label={envStatus.recommended_backend.toUpperCase()}
                color={envStatus.recommended_backend === 'cuda' ? 'success' : 'default'}
                size="small"
              />
            </Box>

            {isAllReady ? (
              <Alert severity="success" sx={{ mt: 2 }}>
                {t('env.check.ready')}
              </Alert>
            ) : (
              <Alert severity="warning" sx={{ mt: 2 }}>
                {t('env.check.missing')}
              </Alert>
            )}
          </Box>
        )}

        {step === 'selecting' && release && (
          <Box>
            <Typography variant="h6" gutterBottom>
              {t('env.check.selectVersion')}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {t('env.check.latestVersion')}: {release.tag_name} ({new Date(release.published_at).toLocaleDateString()})
            </Typography>

            {release.assets.length === 0 ? (
              <Alert severity="info">{t('env.check.noWindowsAssets')}</Alert>
            ) : (
              <List dense sx={{ maxHeight: 300, overflow: 'auto' }}>
                {release.assets.map((asset) => {
                  const isCuda = asset.name.toLowerCase().includes('cuda');
                  const isVulkan = asset.name.toLowerCase().includes('vulkan');
                  const isRecommended =
                    (envStatus?.recommended_backend === 'cuda' && isCuda) ||
                    (envStatus?.recommended_backend === 'vulkan' && isVulkan) ||
                    (envStatus?.recommended_backend === 'cpu' && !isCuda && !isVulkan);

                  return (
                    <ListItemButton
                      key={asset.name}
                      selected={selectedAsset?.name === asset.name}
                      onClick={() => setSelectedAsset(asset)}
                      sx={{
                        borderRadius: 1,
                        mb: 0.5,
                        border: '1px solid',
                        borderColor: selectedAsset?.name === asset.name ? 'primary.main' : 'divider',
                      }}
                    >
                      <ListItemIcon sx={{ minWidth: 36 }}>
                        <DownloadIcon
                          color={selectedAsset?.name === asset.name ? 'primary' : 'action'}
                          fontSize="small"
                        />
                      </ListItemIcon>
                      <ListItemText
                        primary={
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography variant="body2" noWrap sx={{ flexGrow: 1 }}>
                              {asset.name}
                            </Typography>
                            {isRecommended && (
                              <Chip label={t('env.check.recommendedChip')} color="success" size="small" />
                            )}
                          </Box>
                        }
                        secondary={formatBytes(asset.size)}
                      />
                    </ListItemButton>
                  );
                })}
              </List>
            )}

            {errorMsg && (
              <Alert severity="error" sx={{ mt: 1 }}>{errorMsg}</Alert>
            )}
          </Box>
        )}

        {step === 'downloading' && (
          <Box sx={{ py: 2 }}>
            <Typography gutterBottom>
              {t('env.check.downloading')} {selectedAsset?.name || 'llama.cpp'}...
            </Typography>
            <LinearProgress
              variant="determinate"
              value={downloadProgress?.progress_percent ?? 0}
              sx={{ mb: 1, height: 8, borderRadius: 4 }}
            />
            <Typography variant="body2" color="text.secondary">
              {downloadProgress
                ? `${downloadProgress.progress_percent.toFixed(1)}%  (${formatBytes(downloadProgress.downloaded_bytes)} / ${formatBytes(downloadProgress.total_bytes)})`
                : t('env.check.connecting')}
            </Typography>
            {errorMsg && (
              <Alert severity="error" sx={{ mt: 1 }}>{errorMsg}</Alert>
            )}
          </Box>
        )}

        {step === 'done' && envStatus && (
          <Box>
            <Alert severity="success" sx={{ mb: 2 }}>
              {t('env.check.downloadComplete')}
            </Alert>
            <List dense>
              <ListItem>
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <CheckCircleIcon color="success" fontSize="small" />
                </ListItemIcon>
                <ListItemText
                  primary={t('env.check.llama.found')}
                  secondary={envStatus.llama_cpp_path || undefined}
                />
              </ListItem>
            </List>
            <Alert severity="success">
              {t('env.check.ready')}
            </Alert>
          </Box>
        )}

        {step === 'error' && (
          <Box>
            <Alert severity="error">
              {t('env.check.checkFailed')}: {errorMsg}
            </Alert>
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        {step === 'checking' && (
          <Button onClick={handleSkip}>{t('env.check.skip')}</Button>
        )}

        {step === 'result' && (
          <>
            <Button onClick={handleSkip}>{t('env.check.skip')}</Button>
            {!isAllReady && (
              <Button variant="contained" onClick={handleFetchRelease}>
                {t('env.check.downloadLlama')}
              </Button>
            )}
            {isAllReady && (
              <Button variant="contained" onClick={handleFinish}>
                {t('env.check.startUsing')}
              </Button>
            )}
          </>
        )}

        {step === 'selecting' && (
          <>
            <Button onClick={() => { setStep('result'); setErrorMsg(''); }}>{t('env.check.back')}</Button>
            <Button
              variant="contained"
              onClick={handleDownload}
              disabled={!selectedAsset}
            >
              {t('env.check.downloadSelected')}
            </Button>
          </>
        )}

        {step === 'downloading' && (
          <Button disabled>{t('env.check.downloadingStatus')}</Button>
        )}

        {step === 'done' && (
          <Button variant="contained" onClick={handleFinish}>
            {t('env.check.startUsing')}
          </Button>
        )}

        {step === 'error' && (
          <Button onClick={handleSkip}>{t('env.check.skip')}</Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

// ── Helpers ────────────────────────────────────────────────────────

function selectRecommendedAsset(assets: GithubAsset[], backend: string): GithubAsset | null {
  const lowerNames = assets.map((a) => a.name.toLowerCase());

  if (backend === 'cuda') {
    // Prefer CUDA build
    const idx = lowerNames.findIndex((n) => n.includes('cuda'));
    if (idx >= 0) return assets[idx];
  }

  if (backend === 'vulkan') {
    // Prefer Vulkan build
    const idx = lowerNames.findIndex((n) => n.includes('vulkan'));
    if (idx >= 0) return assets[idx];
  }

  // Fallback: prefer non-cuda, non-vulkan (CPU), or just the first one
  const cpuIdx = lowerNames.findIndex((n) => !n.includes('cuda') && !n.includes('vulkan'));
  if (cpuIdx >= 0) return assets[cpuIdx];

  return assets[0] || null;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}
