import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  Button,
  Paper,
  List,
  ListItem,
  ListItemText,
  LinearProgress,
  Chip,
  Alert,
  Tooltip,
  CircularProgress,
  IconButton,
  Collapse,
} from '@mui/material';
import SystemUpdateIcon from '@mui/icons-material/SystemUpdate';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import FolderIcon from '@mui/icons-material/Folder';
import DownloadIcon from '@mui/icons-material/Download';
import PauseIcon from '@mui/icons-material/Pause';
import StopIcon from '@mui/icons-material/Stop';
import ReplayIcon from '@mui/icons-material/Replay';
import MemoryIcon from '@mui/icons-material/Memory';
import VideogameAssetIcon from '@mui/icons-material/VideogameAsset';
import SearchIcon from '@mui/icons-material/Search';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import {
  getLatestLlamaRelease,
  downloadLlamaCpp,
  detectSystemCudaVersion,
  type GithubRelease,
  type GithubAsset,
} from '../../services/environment';
import { getAvailableBackends } from '../../services/server';
import { getSettings } from '../../services/settings';
import type { BackendInfo } from '../../types/server';
import { useI18n } from '../../i18n';
import { useServerStore } from '../../store/useServerStore';
import { useBackendDownloadStore } from '../../store/useBackendDownloadStore';

// ── Helpers ───────────────────────────────────────────────────────

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

type BuildType = 'cuda' | 'vulkan' | 'cpu' | 'cudart' | 'other';

function classifyAsset(name: string): BuildType {
  const lower = name.toLowerCase();
  if (lower.includes('cudart')) return 'cudart';
  if (lower.includes('cuda') || lower.includes('cublas')) return 'cuda';
  if (lower.includes('vulkan')) return 'vulkan';
  if (lower.includes('openblas') || (lower.includes('win') && !lower.includes('cuda') && !lower.includes('vulkan'))) return 'cpu';
  return 'other';
}

function extractCudaVersion(name: string): string | null {
  const m = name.match(/cu(\d+\.\d+(?:\.\d+)?)/i);
  return m ? `CUDA ${m[1]}` : null;
}

function getBuildLabel(asset: GithubAsset): string {
  const t = classifyAsset(asset.name);
  const cudaVer = extractCudaVersion(asset.name);
  switch (t) {
    case 'cuda': return cudaVer ? `CUDA GPU · ${cudaVer}` : 'CUDA GPU';
    case 'cudart': return cudaVer ? `CUDA Runtime · ${cudaVer}` : 'CUDA Runtime';
    case 'vulkan': return 'Vulkan GPU';
    case 'cpu': return 'CPU';
    default: return 'Other';
  }
}

function getBuildColor(t: BuildType): 'primary' | 'secondary' | 'default' | 'warning' | 'info' {
  switch (t) {
    case 'cuda': return 'primary';
    case 'cudart': return 'info';
    case 'vulkan': return 'secondary';
    case 'cpu': return 'default';
    default: return 'warning';
  }
}

function getBuildIcon(t: BuildType) {
  if (t === 'cuda' || t === 'vulkan' || t === 'cudart') return <VideogameAssetIcon sx={{ fontSize: 16 }} />;
  if (t === 'cpu') return <MemoryIcon sx={{ fontSize: 16 }} />;
  return <FolderIcon sx={{ fontSize: 16 }} />;
}

/** 根据系统 CUDA 版本和可用 assets 确定实际下载的构建类型
 *  返回 type 为明确分类标签：'CPU' | 'CUDA 12' | 'CUDA 13' | 'CUDA 12（推荐 CUDA 13 不可用）'
 *  规则：CUDA < 13.1 → cu12；CUDA >= 13.1 → cu13（不可用则回退 cu12 并标注）
 */
function determineDownloadType(candidates: GithubAsset[], cudaVersion: string | null): { type: string; asset?: GithubAsset; cudartAsset?: GithubAsset } {
  const cudaMajor = cudaVersion ? parseFloat(cudaVersion) : 0;
  const needCuda = cudaMajor > 0;

  if (!needCuda) {
    const cpuAsset = candidates.find((a) => classifyAsset(a.name) !== 'cudart' && classifyAsset(a.name) !== 'other')
      ?? candidates[0];
    return { type: 'CPU', asset: cpuAsset };
  }

  let best: GithubAsset | undefined;
  let cudartAsset: GithubAsset | undefined;
  let selectedType = '';

  // 尝试 cu13（CUDA >= 13.1 时）
  if (cudaMajor >= 13.1) {
    best = candidates.find((a) => classifyAsset(a.name) === 'cuda' && a.name.toLowerCase().includes('cu13'));
    if (best) {
      selectedType = 'CUDA 13';
      cudartAsset = candidates.find((a) => classifyAsset(a.name) === 'cudart' && a.name.toLowerCase().includes('cu13'));
      // cudart 没有 cu13 版本则回退到 cu12
      if (!cudartAsset) {
        cudartAsset = candidates.find((a) => classifyAsset(a.name) === 'cudart' && a.name.toLowerCase().includes('cu12'));
      }
    }
  }

  // 尝试 cu12（CUDA < 13.1 时，或 cu13 不可用时回退）
  if (!best) {
    best = candidates.find((a) => classifyAsset(a.name) === 'cuda' && a.name.toLowerCase().includes('cu12'));
    if (best) {
      selectedType = cudaMajor >= 13.1
        ? 'CUDA 12（推荐 CUDA 13 不可用）'
        : 'CUDA 12';
      if (!cudartAsset) {
        cudartAsset = candidates.find((a) => classifyAsset(a.name) === 'cudart' && a.name.toLowerCase().includes('cu12'));
      }
    }
  }

  // 兜底：任意 CUDA 版本
  if (!best) {
    best = candidates.find((a) => classifyAsset(a.name) === 'cuda');
    if (best) {
      selectedType = extractCudaVersion(best.name) || 'CUDA';
      if (!cudartAsset) {
        cudartAsset = candidates.find((a) => classifyAsset(a.name) === 'cudart');
      }
    }
  }

  if (best) {
    return { type: selectedType, asset: best, cudartAsset };
  }

  // 完全找不到 CUDA → CPU
  const cpuAsset = candidates.find((a) => classifyAsset(a.name) !== 'cudart' && classifyAsset(a.name) !== 'other')
    ?? candidates[0];
  return { type: 'CPU', asset: cpuAsset };
}

// ── Component ─────────────────────────────────────────────────────

export default function RuntimeManageTab() {
  const t = useI18n((s) => s.t);
  const incrementBackendRefresh = useServerStore((s) => s.incrementBackendRefresh);
  const [backendsDir, setBackendsDir] = useState('');

  // ── A. 已安装版本 ──────────────────────────────────────────────
  const [installedBackends, setInstalledBackends] = useState<BackendInfo[]>([]);
  const [loadingInstalled, setLoadingInstalled] = useState(false);

  // ── A. 检测更新状态 ─────────────────────────────────────────────
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [latestReleaseForUpdate, setLatestReleaseForUpdate] = useState<GithubRelease | null>(null);
  const [updateCheckDone, setUpdateCheckDone] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  // ── B. 下载其他版本 ────────────────────────────────────────────
  const [latestRelease, setLatestRelease] = useState<GithubRelease | null>(null);
  const [checkingRelease, setCheckingRelease] = useState(false);
  const [releaseError, setReleaseError] = useState<string | null>(null);
  const [releaseExpanded, setReleaseExpanded] = useState(false);

  // Track last llama.cpp install path (for cudart extraction target)
  const [lastLlamaInstallPath, setLastLlamaInstallPath] = useState<string | null>(null);

  // CUDA 版本检测
  const [systemCudaVersion, setSystemCudaVersion] = useState<string | null>(null);

  // Global backend download store
  const backendDownloadTasks = useBackendDownloadStore((s) => s.tasks);
  const backendStartDownload = useBackendDownloadStore((s) => s.startDownload);
  const backendCompleteDownload = useBackendDownloadStore((s) => s.completeDownload);
  const backendFailDownload = useBackendDownloadStore((s) => s.failDownload);
  const backendPauseDownload = useBackendDownloadStore((s) => s.pauseDownload);
  const backendCancelDownload = useBackendDownloadStore((s) => s.cancelDownload);
  const backendSetActiveAsset = useBackendDownloadStore((s) => s.setActiveAsset);
  const backendInitListeners = useBackendDownloadStore((s) => s.initListeners);

  // ── Init global backend download listeners ──────────────────────
  useEffect(() => {
    backendInitListeners();
  }, [backendInitListeners]);

  // ── A. 加载已安装版本 ─────────────────────────────────────────
  const handleLoadInstalled = useCallback(async () => {
    setLoadingInstalled(true);
    try {
      const backends = await getAvailableBackends();
      setInstalledBackends(backends);
    } catch (e) {
      console.error('加载已安装版本失败:', e);
    } finally {
      setLoadingInstalled(false);
    }
  }, []);

  // ── A. 检测更新 ───────────────────────────────────────────────
  const handleCheckUpdate = useCallback(async () => {
    setCheckingUpdate(true);
    setUpdateError(null);
    setUpdateCheckDone(false);
    setLatestReleaseForUpdate(null);
    try {
      const release = await getLatestLlamaRelease();
      setLatestReleaseForUpdate(release);
      setUpdateCheckDone(true);

      // 同时检测系统 CUDA 版本
      try {
        const cudaVer = await detectSystemCudaVersion();
        setSystemCudaVersion(cudaVer);
      } catch (e) {
        console.warn('CUDA version detection failed, continuing without it', e);
      }
    } catch (e) {
      setUpdateError(t('backendTab.cannotFetch'));
    } finally {
      setCheckingUpdate(false);
    }
  }, [t]);

  // ── B. 获取最新 Release ────────────────────────────────────────
  const handleCheckRelease = useCallback(async () => {
    setCheckingRelease(true);
    setReleaseError(null);
    try {
      const release = await getLatestLlamaRelease();
      setLatestRelease(release);
      setReleaseExpanded(true);
    } catch (e) {
      setReleaseError(t('backendTab.cannotFetch'));
    } finally {
      setCheckingRelease(false);
    }
  }, [t]);

  // ── Download handler ──────────────────────────────────────────
  const handleDownload = useCallback(async (asset: GithubAsset, extractTo?: string) => {
    const assetName = asset.name;
    const baseDir = backendsDir || '';
    const assetBaseName = asset.name.replace(/\.(zip|tar\.gz|gz|7z)$/i, '');
    const targetDir = baseDir ? `${baseDir}/${assetBaseName}` : '';
    const defaultExtractDir = targetDir || undefined;
    const finalExtractDir = extractTo ?? defaultExtractDir;

    backendStartDownload(assetName, asset.browserDownloadUrl, targetDir, finalExtractDir);

    try {
      const extractedPath = await downloadLlamaCpp(
        asset.browserDownloadUrl,
        targetDir,
        finalExtractDir,
      );

      backendCompleteDownload(assetName, extractedPath);

      const buildType = classifyAsset(assetName);
      if (buildType === 'cuda' || buildType === 'vulkan' || buildType === 'cpu') {
        setLastLlamaInstallPath(extractedPath);
      }

      incrementBackendRefresh();
      await handleLoadInstalled();
    } catch (e) {
      backendFailDownload(assetName, String(e));
    } finally {
      backendSetActiveAsset(null);
    }
  }, [backendsDir, handleLoadInstalled, incrementBackendRefresh, backendStartDownload, backendCompleteDownload, backendFailDownload, backendSetActiveAsset]);

  // ── 立即更新：下载最新版本推荐 asset ──────────────────────────
  const handleUpdateNow = useCallback(async () => {
    if (!latestReleaseForUpdate) return;

    // 检测系统 CUDA 版本（使用已检测的结果或重新检测）
    let cudaVersion = systemCudaVersion;
    if (!cudaVersion) {
      try {
        cudaVersion = await detectSystemCudaVersion();
      } catch (e) {
        console.warn('Failed to detect CUDA version for update', e);
      }
    }

    // 找 Windows x64 的候选 assets
    const candidates = latestReleaseForUpdate.assets.filter((a) => {
      const lower = a.name.toLowerCase();
      return (lower.includes('win') || lower.includes('windows')) && lower.includes('x64');
    });

    // 使用统一的选择函数
    const { asset: best, cudartAsset } = determineDownloadType(candidates, cudaVersion);
    if (!best) return;

    // 开始下载 llama.cpp 主程序
    const assetName = best.name;
    const baseDir = backendsDir || '';
    const assetBaseName = best.name.replace(/\.(zip|tar\.gz|gz|7z)$/i, '');
    const targetDir = baseDir ? `${baseDir}/${assetBaseName}` : '';

    backendStartDownload(assetName, best.browserDownloadUrl, targetDir);

    try {
      // 下载并解压 llama.cpp
      const extractedPath = await downloadLlamaCpp(best.browserDownloadUrl, targetDir);

      backendCompleteDownload(assetName, extractedPath);

      // 如果有 cudart asset，下载并解压到同一目录
      if (cudartAsset && extractedPath) {
        const cudartName = cudartAsset.name;
        backendStartDownload(cudartName, cudartAsset.browserDownloadUrl, extractedPath, extractedPath);

        try {
          await downloadLlamaCpp(cudartAsset.browserDownloadUrl, extractedPath, extractedPath);
          backendCompleteDownload(cudartName);
        } catch (e) {
          console.warn('下载 CUDA Runtime 失败:', e);
          backendFailDownload(cudartName, String(e));
        }
      }

      // 刷新后端列表
      incrementBackendRefresh();
      await handleLoadInstalled();
    } catch (e) {
      backendFailDownload(assetName, String(e));
    } finally {
      backendSetActiveAsset(null);
    }
  }, [latestReleaseForUpdate, installedBackends, backendsDir, systemCudaVersion, handleLoadInstalled, incrementBackendRefresh, backendStartDownload, backendCompleteDownload, backendFailDownload, backendSetActiveAsset]);

  // Initial load
  useEffect(() => {
    const init = async () => {
      let dir = '';
      try {
        const settings = await getSettings();
        dir = settings.backendsDir;
        setBackendsDir(dir);
      } catch (e) {
        console.warn('Failed to load backendsDir from settings, using empty fallback', e);
      }
      handleLoadInstalled();
      // 自动检查更新 / 获取 release 数据，同时检测 CUDA 版本
      handleCheckUpdate();
    };
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Derived values ─────────────────────────────────────────────

  const windowsAssets = (latestRelease?.assets ?? []).filter((a) => {
    const lower = a.name.toLowerCase();
    return (lower.includes('win') || lower.includes('windows')) && lower.includes('x64');
  });

  const sortedAssets = [...windowsAssets].sort((a, b) => {
    const aScore = classifyAsset(a.name) !== 'other' && classifyAsset(a.name) !== 'cudart' ? -1 : 0;
    const bScore = classifyAsset(b.name) !== 'other' && classifyAsset(b.name) !== 'cudart' ? -1 : 0;
    return aScore - bScore;
  });

  // 「下载其他版本」中的本机推荐
  const releaseCandidates = latestRelease?.assets.filter((a) => {
    const lower = a.name.toLowerCase();
    return (lower.includes('win') || lower.includes('windows')) && lower.includes('x64');
  }) ?? [];

  const { asset: recommendedAsset, cudartAsset: recommendedCudart } = systemCudaVersion && parseFloat(systemCudaVersion) >= 12.4
    ? determineDownloadType(releaseCandidates, systemCudaVersion)
    : { asset: undefined as GithubAsset | undefined, cudartAsset: undefined as GithubAsset | undefined };

  const isRecommended = (asset: GithubAsset) =>
    !!(recommendedAsset && recommendedAsset.name === asset.name) || !!(recommendedCudart && recommendedCudart.name === asset.name);

  // Check if installed version matches latest
  const installedVersionStr = installedBackends
    .filter((b) => b.exists)
    .map((b) => b.version)
    .find((v) => !!v) ?? null;

  // Extract build number from version string (e.g. "version: 3825 (abc)" -> "b3825")
  // GitHub tag format: "b3825"
  const extractBuildNumber = (versionStr: string | null): string | null => {
    if (!versionStr) return null;
    // Match patterns like "version: 3825", "version 3825", "b3825"
    const m = versionStr.match(/b(\d+)/i) || versionStr.match(/version[:\s]+([0-9]+)/i);
    if (m) return `b${m[1]}`;
    return null;
  };

  const installedBuildNumber = extractBuildNumber(installedVersionStr);
  const latestBuildNumber = latestReleaseForUpdate?.tagName ?? null;

  const hasNewVersion = updateCheckDone &&
    latestReleaseForUpdate !== null &&
    installedBackends.filter((b) => b.exists).length > 0 &&
    installedBuildNumber !== latestBuildNumber;

  const isUpToDate = updateCheckDone &&
    latestReleaseForUpdate !== null &&
    installedBackends.filter((b) => b.exists).length > 0 &&
    installedBuildNumber === latestBuildNumber;

  return (
    <Box sx={{ height: '100%', overflow: 'auto', p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>

      {/* ── A. 已安装版本区域 ─────────────────────────────────── */}
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              {t('backendTab.installedVersions')}
            </Typography>
            {loadingInstalled && <CircularProgress size={14} />}
          </Box>
          <Button
            variant="outlined"
            size="small"
            onClick={handleCheckUpdate}
            disabled={checkingUpdate || loadingInstalled}
            startIcon={checkingUpdate ? <CircularProgress size={14} /> : <SearchIcon />}
          >
            {checkingUpdate ? t('backend.checking') : t('backend.checkUpdate')}
          </Button>
        </Box>

        {installedBackends.filter((b) => b.exists).length === 0 && !loadingInstalled && (
          <Typography variant="body2" color="text.secondary">
            {t('backendTab.noInstalled')}
          </Typography>
        )}

        {installedBackends.filter((b) => b.exists).length > 0 && (
          <List dense disablePadding>
            {installedBackends.filter((b) => b.exists).map((backend) => {
              const isActive = backend.exists;
              return (
                <ListItem
                  key={backend.name}
                  disablePadding
                  disableGutters
                  sx={{
                    py: 0.75,
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                    '&:last-child': { borderBottom: 'none' },
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, width: '100%' }}>
                    {isActive ? (
                      <CheckCircleIcon sx={{ fontSize: 18, color: 'success.main', mt: 0.25, flexShrink: 0 }} />
                    ) : (
                      <WarningAmberIcon sx={{ fontSize: 18, color: 'warning.main', mt: 0.25, flexShrink: 0 }} />
                    )}
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>
                          {backend.name}
                        </Typography>
                        <Chip
                          label={isActive ? t('backendTab.available') : t('backendTab.unavailable')}
                          size="small"
                          color={isActive ? 'success' : 'default'}
                          variant="outlined"
                          sx={{ height: 18, fontSize: '0.65rem' }}
                        />
                        {backend.version && (
                          <Chip
                            label={backend.version}
                            size="small"
                            color="default"
                            variant="outlined"
                            sx={{ height: 18, fontSize: '0.65rem', fontFamily: 'monospace' }}
                          />
                        )}
                      </Box>
                      {backend.path && (
                        <Tooltip title={backend.path} placement="bottom-start">
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ display: 'block', mt: 0.25, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                          >
                            {backend.path}
                          </Typography>
                        </Tooltip>
                      )}
                    </Box>
                  </Box>
                </ListItem>
              );
            })}
          </List>
        )}

        {/* 检测更新结果区域 */}
        {updateError && (
          <Alert severity="error" sx={{ mt: 1 }}>{updateError}</Alert>
        )}

        {isUpToDate && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
            <CheckCircleOutlinedIcon sx={{ fontSize: 16, color: 'success.main' }} />
            <Typography variant="body2" color="success.main">
              {t('backend.latestVersion')}
            </Typography>
          </Box>
        )}

        {hasNewVersion && latestReleaseForUpdate && (
          <Box
            sx={{
              mt: 1.5,
              p: 1.5,
              borderRadius: 1,
              border: '1px solid',
              borderColor: 'warning.main',
              bgcolor: 'warning.50',
              display: 'flex',
              flexDirection: 'column',
              gap: 1,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <SystemUpdateIcon sx={{ fontSize: 18, color: 'warning.main' }} />
                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                  {t('backend.newVersionAvailable')}: <strong>{latestReleaseForUpdate.tagName}</strong>
                </Typography>
              </Box>
              <Button
                size="small"
                variant="contained"
                color="warning"
                startIcon={<DownloadIcon />}
                onClick={handleUpdateNow}
                sx={{ height: 28, fontSize: '0.75rem' }}
              >
                {t('backend.updateNow')}
              </Button>
            </Box>
            {systemCudaVersion && latestReleaseForUpdate && (() => {
              const candidates = latestReleaseForUpdate.assets.filter((a) => {
                const lower = a.name.toLowerCase();
                return (lower.includes('win') || lower.includes('windows')) && lower.includes('x64');
              });
              const { type } = determineDownloadType(candidates, systemCudaVersion);

              return (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <Chip
                    label={`${t('backendTab.systemCuda')} ${systemCudaVersion}`}
                    size="small"
                    color="info"
                    variant="outlined"
                    sx={{ height: 20, fontSize: '0.65rem' }}
                  />
                  <Typography variant="caption" color="text.secondary">
                    {t('backendTab.willDownload')} {type} {t('backendTab.acceleratedVersion')}
                  </Typography>
                </Box>
              );
            })()}
          </Box>
        )}

        {/* 更新中的下载进度 */}
        {latestReleaseForUpdate && (() => {
          const updateAssets = latestReleaseForUpdate.assets.filter((a) => {
            const lower = a.name.toLowerCase();
            return (lower.includes('win') || lower.includes('windows')) && lower.includes('x64');
          });
          // 显示所有正在下载/已完成/出错的 assets 进度
          const activeItems = updateAssets.filter((a) => backendDownloadTasks[a.name]);
          if (activeItems.length === 0) return null;
          return (
            <Box sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
              {activeItems.map((asset) => {
                const task = backendDownloadTasks[asset.name];
                if (!task) return null;
                const buildType = classifyAsset(asset.name);
                const label = buildType === 'cudart' ? 'CUDA Runtime' : 'llama.cpp';
                const isDownloading = task.status === 'downloading';
                const isSuccess = task.status === 'completed';
                const isError = task.status === 'error';
                const isPaused = task.status === 'paused';
                return (
                  <Box
                    key={asset.name}
                    sx={{
                      p: 1.5,
                      borderRadius: 1,
                      border: '1px solid',
                      borderColor: isError ? 'error.main' : isPaused ? 'warning.main' : isSuccess ? 'success.main' : 'divider',
                      bgcolor: isError ? 'error.50' : isPaused ? 'warning.50' : isSuccess ? 'success.50' : 'background.paper',
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        {getBuildIcon(buildType)}
                        <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.8rem' }}>
                          {label}
                        </Typography>
                        <Chip
                          label={getBuildLabel(asset)}
                          size="small"
                          color={getBuildColor(buildType)}
                          variant="outlined"
                          sx={{ height: 18, fontSize: '0.6rem' }}
                        />
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        {isDownloading && !task.progress && <CircularProgress size={14} />}
                        {isSuccess && <CheckCircleIcon sx={{ fontSize: 16, color: 'success.main' }} />}
                        {isDownloading && (
                          <>
                            <Tooltip title={t('backendTab.pause')}>
                              <IconButton size="small" onClick={() => backendPauseDownload(asset.name)} sx={{ p: 0.25 }}>
                                <PauseIcon sx={{ fontSize: 16 }} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title={t('backendTab.stopDownload')}>
                              <IconButton size="small" onClick={() => backendCancelDownload(asset.name)} sx={{ p: 0.25 }}>
                                <StopIcon sx={{ fontSize: 16 }} />
                              </IconButton>
                            </Tooltip>
                          </>
                        )}
                      </Box>
                    </Box>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ display: 'block', mb: 0.5, fontFamily: 'monospace', fontSize: '0.7rem' }}
                    >
                      {asset.name}
                    </Typography>
                    {isDownloading && task.progress && (
                      <Box>
                        <LinearProgress
                          variant="determinate"
                          value={task.progress.percent}
                          sx={{ height: 6, borderRadius: 3 }}
                        />
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
                          <Typography variant="caption" color="text.secondary">
                            {formatSize(task.progress.downloadedBytes)} / {formatSize(task.progress.totalBytes)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                            {task.progress.percent.toFixed(1)}%
                          </Typography>
                        </Box>
                      </Box>
                    )}
                    {(isDownloading || isPaused) && !task.progress && (
                      <Typography variant="caption" color="text.secondary">
                        {isPaused ? t('backendTab.paused') : t('backendTab.downloading')}
                      </Typography>
                    )}
                    {isPaused && task.progress && (
                      <Box>
                        <LinearProgress
                          variant="determinate"
                          value={task.progress.percent}
                          sx={{ height: 6, borderRadius: 3, '& .MuiLinearProgress-bar': { bgcolor: 'warning.main' } }}
                        />
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 0.5 }}>
                          <Typography variant="caption" color="warning.main" sx={{ fontWeight: 500 }}>
                            {t('backendTab.paused')} · {formatSize(task.progress.downloadedBytes)} / {formatSize(task.progress.totalBytes)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                            {task.progress.percent.toFixed(1)}%
                          </Typography>
                        </Box>
                      </Box>
                    )}
                    {isSuccess && (
                      <Typography variant="caption" color="success.main" sx={{ fontWeight: 500 }}>
                        {t('backendTab.downloaded')}
                      </Typography>
                    )}
                    {isError && (
                      <Alert severity="error" sx={{ mt: 0.5, py: 0.25, fontSize: '0.75rem' }}>
                        {task.error}
                      </Alert>
                    )}
                  </Box>
                );
              })}
            </Box>
          );
        })()}
      </Paper>

      {/* ── B. 下载其他版本区域 ──────────────────────────────── */}
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              {t('backendTab.downloadOtherVersions')}
            </Typography>
            {latestRelease && (
              <Chip
                label={latestRelease.tagName}
                size="small"
                color="primary"
                variant="outlined"
                sx={{ height: 18, fontSize: '0.65rem' }}
              />
            )}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {latestRelease && (
              <IconButton
                size="small"
                onClick={() => setReleaseExpanded((v) => !v)}
                sx={{ p: 0.5 }}
              >
                {releaseExpanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
              </IconButton>
            )}
            <Button
              variant="outlined"
              size="small"
              onClick={handleCheckRelease}
              disabled={checkingRelease}
              startIcon={checkingRelease ? <CircularProgress size={14} /> : <DownloadIcon />}
            >
              {checkingRelease ? t('backendTab.fetching') : latestRelease ? t('backendTab.refreshVersion') : t('backendTab.viewAvailable')}
            </Button>
          </Box>
        </Box>

        {releaseError && (
          <Alert severity="error" sx={{ mb: 1 }}>{releaseError}</Alert>
        )}

        {latestRelease && (
          <Box>
            <Typography variant="caption" color="text.secondary">
              {t('backendTab.publishedAt')} {new Date(latestRelease.publishedAt).toLocaleString()}
            </Typography>

            <Collapse in={releaseExpanded}>
              <Box sx={{ mt: 1.5 }}>
                {sortedAssets.length === 0 && (
                  <Typography variant="body2" color="text.secondary">
                    {t('backendTab.noWindowsBuilds')}
                  </Typography>
                )}

                <List dense disablePadding>
                  {sortedAssets.map((asset) => {
                    const buildType = classifyAsset(asset.name);
                    const task = backendDownloadTasks[asset.name];
                    const isDownloading = task?.status === 'downloading';
                    const isSuccess = task?.status === 'completed';
                    const isPaused = task?.status === 'paused';
                    const cudaVer = extractCudaVersion(asset.name);
                    const isCudart = buildType === 'cudart';

                    return (
                      <ListItem
                        key={asset.name}
                        disablePadding
                        disableGutters
                        sx={{
                          py: 0.75,
                          px: 1,
                          mb: 0.5,
                          borderRadius: 1,
                          border: '1px solid',
                          borderColor: 'divider',
                          '&:hover': { bgcolor: 'action.hover' },
                        }}
                      >
                        <Box sx={{ width: '100%' }}>
                          {/* Row 1: name + chips + download button */}
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                            <Box sx={{ mr: 0.25 }}>{getBuildIcon(buildType)}</Box>
                            <ListItemText
                              primary={
                                <Typography
                                  variant="body2"
                                  noWrap
                                  sx={{ maxWidth: 260, fontFamily: 'monospace', fontSize: '0.78rem' }}
                                >
                                  {asset.name}
                                </Typography>
                              }
                              sx={{ flex: 1, minWidth: 0, my: 0 }}
                            />
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
                              {isRecommended(asset) && (
                                <Chip
                                  label={t('backendTab.localRecommended')}
                                  size="small"
                                  color="success"
                                  sx={{ ml: 1, height: 18, fontSize: '0.65rem' }}
                                />
                              )}
                              <Chip
                                label={getBuildLabel(asset)}
                                size="small"
                                color={getBuildColor(buildType)}
                                variant="outlined"
                                sx={{ height: 20, fontSize: '0.65rem' }}
                              />
                              {cudaVer && buildType !== 'cudart' && (
                                <Chip
                                  label={cudaVer}
                                  size="small"
                                  color="info"
                                  variant="outlined"
                                  sx={{ height: 20, fontSize: '0.65rem' }}
                                />
                              )}
                              <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                                {formatSize(asset.size)}
                              </Typography>

                              {/* Download / Pause / Stop button */}
                              {isDownloading ? (
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
                                  <Tooltip title={t('backendTab.pause')}>
                                    <IconButton
                                      size="small"
                                      onClick={() => backendPauseDownload(asset.name)}
                                      sx={{ p: 0.25 }}
                                    >
                                      <PauseIcon sx={{ fontSize: 16 }} />
                                    </IconButton>
                                  </Tooltip>
                                  <Tooltip title={t('backendTab.stopDownload')}>
                                    <IconButton
                                      size="small"
                                      onClick={() => backendCancelDownload(asset.name)}
                                      sx={{ p: 0.25 }}
                                    >
                                      <StopIcon sx={{ fontSize: 16 }} />
                                    </IconButton>
                                  </Tooltip>
                                </Box>
                              ) : isPaused ? (
                                <Tooltip title={t('backendTab.resumeDownload')}>
                                  <IconButton
                                    size="small"
                                    color="primary"
                                    onClick={() =>
                                      handleDownload(
                                        asset,
                                        isCudart && lastLlamaInstallPath ? lastLlamaInstallPath : undefined,
                                      )
                                    }
                                    sx={{ p: 0.5 }}
                                  >
                                    <ReplayIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              ) : isSuccess ? (
                                <Chip label={t('backendTab.downloaded')} size="small" color="success" sx={{ height: 20 }} />
                              ) : (
                                <Tooltip
                                  title={
                                    isCudart && lastLlamaInstallPath
                                      ? `${t('backendTab.cudartExtractHint')}\n${lastLlamaInstallPath}`
                                      : isCudart
                                      ? t('backendTab.cudartDownloadHint')
                                      : t('backendTab.downloadThisVersion')
                                  }
                                >
                                  <IconButton
                                    size="small"
                                    color="primary"
                                    onClick={() =>
                                      handleDownload(
                                        asset,
                                        isCudart && lastLlamaInstallPath ? lastLlamaInstallPath : undefined,
                                      )
                                    }
                                    sx={{ p: 0.5 }}
                                  >
                                    <DownloadIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              )}
                            </Box>
                          </Box>

                          {/* Row 2: cudart hint */}
                          {isCudart && (
                            <Typography
                              variant="caption"
                              color="info.main"
                              sx={{ display: 'block', mt: 0.5, ml: 3 }}
                            >
                              {t('backendTab.cudartHint')}
                              {lastLlamaInstallPath && (
                                <> · {t('backendTab.willExtractTo')} <strong>{lastLlamaInstallPath}</strong></>
                              )}
                            </Typography>
                          )}

                          {/* Row 3: progress bar */}
                          {(isDownloading || isPaused) && task?.progress && (
                            <Box sx={{ mt: 0.75 }}>
                              <LinearProgress
                                variant="determinate"
                                value={task.progress.percent}
                                sx={{
                                  height: 5,
                                  borderRadius: 3,
                                  ...(isPaused ? { '& .MuiLinearProgress-bar': { bgcolor: 'warning.main' } } : {}),
                                }}
                              />
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.25 }}>
                                <Typography variant="caption" color={isPaused ? 'warning.main' : 'text.secondary'} sx={{ fontWeight: isPaused ? 500 : 400 }}>
                                  {isPaused ? `${t('backendTab.paused')} · ` : ''}{formatSize(task.progress.downloadedBytes)} / {formatSize(task.progress.totalBytes)}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {task.progress.percent.toFixed(1)}%
                                </Typography>
                              </Box>
                            </Box>
                          )}
                          {(isDownloading || isPaused) && !task?.progress && (
                            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                              {isPaused ? t('backendTab.paused') : t('backendTab.downloading')}
                            </Typography>
                          )}

                          {/* Row 4: error */}
                          {task?.status === 'error' && (
                            <Alert severity="error" sx={{ mt: 0.75, py: 0.25 }}>
                              {task.error}
                            </Alert>
                          )}
                        </Box>
                      </ListItem>
                    );
                  })}
                </List>
              </Box>
            </Collapse>
          </Box>
        )}

        {!latestRelease && !checkingRelease && !releaseError && (
          <Typography variant="body2" color="text.secondary">
            {t('backendTab.clickToView')}
          </Typography>
        )}
      </Paper>
    </Box>
  );
}
