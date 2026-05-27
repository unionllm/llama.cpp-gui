import { Box, Typography, Button, Divider, List, ListItem, ListItemIcon, ListItemText, useTheme } from '@mui/material';
import UpdateIcon from '@mui/icons-material/SystemUpdate';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import FolderIcon from '@mui/icons-material/Folder';
import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';

interface BackendVersion {
  current: string;
  latest: string;
  hasUpdate: boolean;
}

interface BackupInfo {
  name: string;
  path: string;
  created: string;
}

export default function RuntimeUpdate() {
  const theme = useTheme();
  const [version, setVersion] = useState<BackendVersion | null>(null);
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [checking, setChecking] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const handleCheckUpdate = async () => {
    setChecking(true);
    try {
      const ver = await invoke<BackendVersion>('check_backend_update');
      setVersion(ver);
      // 同时获取备份列表
      const bkList = await invoke<BackupInfo[]>('list_backups');
      setBackups(bkList);
    } catch (error) {
      console.error('检查更新失败:', error);
      // 设置默认值以便界面正常显示
      setVersion({ current: '未知', latest: '未知', hasUpdate: false });
    } finally {
      setChecking(false);
    }
  };

  const handleDownloadUpdate = async () => {
    setDownloading(true);
    try {
      await invoke('download_backend_update');
      if (version) {
        setVersion({ ...version, hasUpdate: false });
      }
    } catch (error) {
      console.error('下载更新失败:', error);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Box>
      {/* 当前版本信息 */}
      <Box
        sx={{
          p: 2,
          borderRadius: 1,
          border: `1px solid ${theme.palette.divider}`,
          bgcolor: theme.palette.background.paper,
          mb: 2,
        }}
      >
        <Typography variant="subtitle2" sx={{ mb: 1 }}>
          llama.cpp 运行库
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <Typography variant="body2" color="text.secondary">
            当前版本:
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            {version?.current ?? '未检测'}
          </Typography>
        </Box>
        {version && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <Typography variant="body2" color="text.secondary">
              最新版本:
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 500 }}>
              {version.latest}
            </Typography>
            {version.hasUpdate ? (
              <UpdateIcon sx={{ fontSize: 16, color: 'warning.main' }} />
            ) : (
              <CheckCircleIcon sx={{ fontSize: 16, color: 'success.main' }} />
            )}
          </Box>
        )}

        <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
          <Button
            variant="outlined"
            size="small"
            onClick={handleCheckUpdate}
            disabled={checking}
          >
            {checking ? '检查中...' : '检查更新'}
          </Button>
          {version?.hasUpdate && (
            <Button
              variant="contained"
              size="small"
              onClick={handleDownloadUpdate}
              disabled={downloading}
            >
              {downloading ? '下载中...' : '下载更新'}
            </Button>
          )}
        </Box>
      </Box>

      {/* 备份管理 */}
      <Box
        sx={{
          p: 2,
          borderRadius: 1,
          border: `1px solid ${theme.palette.divider}`,
          bgcolor: theme.palette.background.paper,
        }}
      >
        <Typography variant="subtitle2" sx={{ mb: 1 }}>
          备份管理
        </Typography>
        {backups.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {version ? '暂无备份' : '检查更新后显示备份列表'}
          </Typography>
        ) : (
          <List dense disablePadding>
            {backups.map((backup, index) => (
              <Box key={backup.name}>
                {index > 0 && <Divider />}
                <ListItem disableGutters sx={{ py: 0.5 }}>
                  <ListItemIcon sx={{ minWidth: 32 }}>
                    <FolderIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                  </ListItemIcon>
                  <ListItemText
                    primary={backup.name}
                    secondary={backup.created}
                  />
                </ListItem>
              </Box>
            ))}
          </List>
        )}
      </Box>
    </Box>
  );
}
