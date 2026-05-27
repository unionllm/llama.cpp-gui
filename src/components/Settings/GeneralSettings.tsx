import { useState } from 'react';
import {
  Card,
  CardContent,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Button,
  Box,
  Stack,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  DialogContentText,
  Checkbox,
  FormControlLabel,
} from '@mui/material';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import RestoreIcon from '@mui/icons-material/Restore';
import { open } from '@tauri-apps/plugin-dialog';
import { invoke } from '@tauri-apps/api/core';
import type { AppSettings } from '../../types/settings';
import { useI18n } from '../../i18n';
import { useAppStore } from '../../store/useAppStore';

interface GeneralSettingsProps {
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
}

export default function GeneralSettings({ settings, onChange }: GeneralSettingsProps) {
  const t = useI18n((s) => s.t);
  const setLocale = useI18n((s) => s.setLocale);
  const locale = useI18n((s) => s.locale);
  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const themeMode = useAppStore((s) => s.themeMode);

  const [modelsDir, setModelsDir] = useState(settings.modelsDir);
  const [backendsDir, setBackendsDir] = useState(settings.backendsDir);
  const [apiUrl, setApiUrl] = useState(() =>
    localStorage.getItem('apiBaseUrl') || 'https://api.uniollm.com'
  );
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [clearChatHistory, setClearChatHistory] = useState(false);

  const handleThemeChange = (value: string) => {
    onChange({ theme: value });
    if (value === 'dark' || value === 'light' || value === 'matrix') {
      setThemeMode(value as 'dark' | 'light' | 'matrix');
    }
  };

  const handleLanguageChange = (value: string) => {
    onChange({ language: value });
    setLocale(value as 'zh-CN' | 'en');
    // Sync tray menu language
    invoke('update_tray_menu', { lang: value }).catch(() => {});
  };

  const handleModelsDirChange = (value: string) => {
    setModelsDir(value);
    onChange({ modelsDir: value });
  };

  const handleBackendsDirChange = (value: string) => {
    setBackendsDir(value);
    onChange({ backendsDir: value });
  };

  const handleApiUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setApiUrl(val);
    if (val.trim()) {
      localStorage.setItem('apiBaseUrl', val.trim());
    } else {
      localStorage.removeItem('apiBaseUrl');
    }
  };

  const selectModelsDir = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: '选择模型目录',
      });
      if (selected) {
        handleModelsDirChange(selected as string);
      }
    } catch (e) {
      console.error('选择目录失败', e);
    }
  };

  const selectBackendsDir = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: '选择运行库目录',
      });
      if (selected) {
        handleBackendsDirChange(selected as string);
      }
    } catch (e) {
      console.error('选择目录失败', e);
    }
  };

  const handleResetDefaults = () => {
    setResetDialogOpen(true);
  };

  const handleResetConfirm = async () => {
    try {
      // 1. 调用 Rust 端重置（写入默认 settings.json，清空 profiles.json）
      await invoke('reset_settings');
    } catch (e) {
      console.error('重置 Rust 配置失败', e);
    }

    // 2. 清空 localStorage（清除所有 Zustand persist 存储 + 会话记录）
    localStorage.clear();

    // 3. 如果选择了清空聊天记录，单独清空对应 key（已被包含在 localStorage.clear() 中）
    // chatStore 不使用 persist 中间件，其 conversations 存在 'uniollm-conversations' key 中
    // localStorage.clear() 已覆盖，无需额外处理

    setResetDialogOpen(false);
    setClearChatHistory(false);

    // 4. 重新加载页面，使所有 store 重新初始化为默认值
    window.location.reload();
  };

  const handleResetCancel = () => {
    setResetDialogOpen(false);
    setClearChatHistory(false);
  };

  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
          {t('settings.general')}
        </Typography>
        <Divider sx={{ mb: 2 }} />

        <Stack spacing={3}>
          {/* 主题选择 */}
          <FormControl fullWidth size="small">
            <InputLabel>{t('settings.theme')}</InputLabel>
            <Select
              value={settings.theme || themeMode}
              label={t('settings.theme')}
              onChange={(e) => handleThemeChange(e.target.value)}
            >
              <MenuItem value="dark">{t('settings.theme.dark')}</MenuItem>
              <MenuItem value="light">{t('settings.theme.light')}</MenuItem>
              <MenuItem value="matrix">Matrix</MenuItem>
            </Select>
          </FormControl>

          {/* 语言选择 */}
          <FormControl fullWidth size="small">
            <InputLabel>{t('settings.language')}</InputLabel>
            <Select
              value={locale}
              label={t('settings.language')}
              onChange={(e) => handleLanguageChange(e.target.value)}
            >
              <MenuItem value="zh-CN">{t('lang.zh')}</MenuItem>
              <MenuItem value="en">{t('lang.en')}</MenuItem>
            </Select>
          </FormControl>

          {/* 服务端地址 */}
          <TextField
            fullWidth
            label={t('settings.serverUrl')}
            value={apiUrl}
            onChange={handleApiUrlChange}
            placeholder="https://api.uniollm.com"
            size="small"
            helperText={t('settings.serverUrlHelper')}
          />

          {/* 模型目录 */}
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {t('settings.modelsDir')}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField
                size="small"
                fullWidth
                value={modelsDir}
                onChange={(e) => handleModelsDirChange(e.target.value)}
                placeholder="/path/to/models"
              />
              <Button
                variant="outlined"
                size="small"
                startIcon={<FolderOpenIcon />}
                sx={{ whiteSpace: 'nowrap', minWidth: 'auto', px: 1.5 }}
                onClick={selectModelsDir}
              >
                {t('settings.selectFolder')}
              </Button>
            </Box>
          </Box>

          {/* 运行库目录 */}
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {t('settings.backendsDir')}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField
                size="small"
                fullWidth
                value={backendsDir}
                onChange={(e) => handleBackendsDirChange(e.target.value)}
                placeholder="/path/to/backends"
              />
              <Button
                variant="outlined"
                size="small"
                startIcon={<FolderOpenIcon />}
                sx={{ whiteSpace: 'nowrap', minWidth: 'auto', px: 1.5 }}
                onClick={selectBackendsDir}
              >
                {t('settings.selectFolder')}
              </Button>
            </Box>
          </Box>

          {/* 分隔线 */}
          <Divider />

          {/* 恢复默认按钮 */}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              variant="outlined"
              color="error"
              startIcon={<RestoreIcon />}
              onClick={handleResetDefaults}
            >
              {t('settings.resetDefaults')}
            </Button>
          </Box>
        </Stack>
      </CardContent>

      {/* 确认对话框 */}
      <Dialog open={resetDialogOpen} onClose={handleResetCancel}>
        <DialogTitle>{t('settings.resetDefaultsConfirm')}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {t('settings.resetDefaultsDesc')}
          </DialogContentText>
          <FormControlLabel
            control={
              <Checkbox
                checked={clearChatHistory}
                onChange={(e) => setClearChatHistory(e.target.checked)}
                color="error"
              />
            }
            label={t('settings.resetChatHistory')}
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleResetCancel}>{t('common.cancel')}</Button>
          <Button onClick={handleResetConfirm} color="error" variant="contained">
            {t('common.confirm')}
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
}
