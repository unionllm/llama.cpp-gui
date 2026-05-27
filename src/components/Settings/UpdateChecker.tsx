import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Button,
  Typography,
  Alert,
  CircularProgress,
  Divider,
} from '@mui/material';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import RefreshIcon from '@mui/icons-material/Refresh';
import { checkForUpdates, type VersionInfo } from '../../services/updater';
import { useI18n } from '../../i18n';

export default function UpdateChecker() {
  const t = useI18n((s) => s.t);
  const [checking, setChecking] = useState(false);
  const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCheckUpdate = useCallback(async () => {
    setChecking(true);
    setError(null);
    try {
      const info = await checkForUpdates();
      setVersionInfo(info);
    } catch {
      setError(t('updater.checkFailed'));
    } finally {
      setChecking(false);
    }
  }, [t]);

  // 自动检查（组件 mount 时）
  useEffect(() => {
    handleCheckUpdate();
  }, [handleCheckUpdate]);

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString();
    } catch {
      return dateStr;
    }
  };

  return (
    <Box>
      {/* 当前版本 */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
        <Typography variant="body2" color="text.secondary">
          {t('updater.currentVersion')}：
        </Typography>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {versionInfo?.currentVersion ?? '...'}
        </Typography>
      </Box>

      {/* 检查按钮 */}
      <Button
        size="small"
        variant="outlined"
        onClick={handleCheckUpdate}
        disabled={checking}
        startIcon={checking ? <CircularProgress size={14} /> : <RefreshIcon />}
        sx={{ mb: 1.5 }}
      >
        {checking ? t('updater.checking') : t('updater.checkUpdate')}
      </Button>

      {/* 有更新时显示 */}
      {versionInfo?.hasUpdate && (
        <Alert
          severity="info"
          sx={{ mb: 1.5 }}
          action={
            versionInfo.downloadUrl && (
              <Button
                size="small"
                color="inherit"
                href={versionInfo.downloadUrl}
                target="_blank"
                rel="noopener"
                endIcon={<OpenInNewIcon />}
              >
                {t('updater.goDownload')}
              </Button>
            )
          }
        >
          <Typography variant="body2">
            {t('updater.foundNew')} {versionInfo.latestVersion}
            {versionInfo.publishedAt && ` · ${formatDate(versionInfo.publishedAt)}`}
          </Typography>
        </Alert>
      )}

      {/* 已是最新版本 */}
      {versionInfo && !versionInfo.hasUpdate && !error && (
        <Alert severity="success" sx={{ mb: 1.5 }}>
          {t('updater.upToDate')} ✓
        </Alert>
      )}

      {/* 更新说明 */}
      {versionInfo?.hasUpdate && versionInfo.releaseNotes && (
        <>
          <Divider sx={{ mb: 1 }} />
          <Box
            sx={{
              p: 1.5,
              bgcolor: 'background.paper',
              borderRadius: 1,
              border: 1,
              borderColor: 'divider',
            }}
          >
            <Typography variant="subtitle2" gutterBottom>
              {t('updater.releaseNotes')}：
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ whiteSpace: 'pre-wrap', maxHeight: 200, overflow: 'auto' }}
            >
              {versionInfo.releaseNotes.substring(0, 500)}
              {versionInfo.releaseNotes.length > 500 ? '...' : ''}
            </Typography>
          </Box>
        </>
      )}

      {error && <Alert severity="error">{error}</Alert>}
    </Box>
  );
}
