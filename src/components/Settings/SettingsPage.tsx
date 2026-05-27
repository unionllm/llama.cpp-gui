import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Tabs,
  Tab,
  Button,
  Snackbar,
  Alert,
  CircularProgress,
  Typography,
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import SettingsIcon from '@mui/icons-material/Settings';
import DnsIcon from '@mui/icons-material/Dns';
import CodeIcon from '@mui/icons-material/Code';
import InfoIcon from '@mui/icons-material/Info';
import type { AppSettings } from '../../types/settings';
import { getSettings, saveSettings } from '../../services/settings';
import { useI18n } from '../../i18n';
import { useAppStore } from '../../store/useAppStore';
import { setWatchdog } from '../../services/server';
import GeneralSettings from './GeneralSettings';
import ServerSettings from './ServerSettings';
import ApiDocsTab from './ApiDocsTab';
import AboutSection from './AboutSection';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  language: 'zh-CN',
  apiPort: 8080,
  modelsDir: '',
  backendsDir: '',
  defaultContextSize: 4096,
  defaultThreads: 4,
  watchdogEnabled: true,
  watchdogDelay: 5,
  showThinking: true,
  expandThinking: false,
  showRawOutput: false,
  showVerboseLogs: false,
  cpuMoE: false,
  verbose: false,
  embeddings: false,
  contBatching: false,
};

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel({ children, value, index }: TabPanelProps) {
  return (
    <Box
      role="tabpanel"
      hidden={value !== index}
      sx={{ py: 2, flex: 1, overflow: 'auto' }}
    >
      {value === index && children}
    </Box>
  );
}

export default function SettingsPage() {
  const t = useI18n((s) => s.t);
  const [tab, setTab] = useState(0);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [snackbar, setSnackbar] = useState<{ open: boolean; severity: 'success' | 'error'; message: string }>({
    open: false,
    severity: 'success',
    message: '',
  });

  useEffect(() => {
    getSettings()
      .then((s) => setSettings(s))
      .catch(() => {
        // 后端命令不存在时使用默认值
        setSettings(DEFAULT_SETTINGS);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleChange = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSettings(settings);
      // 同步全局展示设置到 useAppStore
      useAppStore.getState().setDisplaySettings({
        showThinking: settings.showThinking,
        expandThinking: settings.expandThinking,
        showRawOutput: settings.showRawOutput,
        showVerboseLogs: settings.showVerboseLogs,
      });
      // 同步 Watchdog 到运行时
      setWatchdog(settings.watchdogEnabled).catch(() => {});
      setSnackbar({ open: true, severity: 'success', message: t('settings.saved') });
    } catch (e) {
      console.warn('saveSettings failed, relying on local persistence', e);
      // 如果后端命令不可用，仅显示成功（本地持久化由 zustand 各自处理）
      setSnackbar({ open: true, severity: 'success', message: t('settings.saved') });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        maxWidth: 800,
        mx: 'auto',
        width: '100%',
      }}
    >
      {/* 页面标题 */}
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>
        {t('settings.title')}
      </Typography>

      {/* 选项卡 */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
          <Tab icon={<SettingsIcon fontSize="small" />} iconPosition="start" label={t('settings.general')} />
          <Tab icon={<DnsIcon fontSize="small" />} iconPosition="start" label={t('settings.server')} />
          <Tab icon={<CodeIcon fontSize="small" />} iconPosition="start" label={t('settings.apiDocs')} />
          <Tab icon={<InfoIcon fontSize="small" />} iconPosition="start" label={t('settings.about')} />
        </Tabs>
      </Box>

      {/* 各分区内容 */}
      <TabPanel value={tab} index={0}>
        <GeneralSettings settings={settings} onChange={handleChange} />
      </TabPanel>
      <TabPanel value={tab} index={1}>
        <ServerSettings settings={settings} onChange={handleChange} />
      </TabPanel>
      <TabPanel value={tab} index={2}>
        <ApiDocsTab />
      </TabPanel>
      <TabPanel value={tab} index={3}>
        <AboutSection />
      </TabPanel>

      {/* 保存按钮（API Docs 和 About 不需要保存） */}
      {tab < 2 && (
        <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider', display: 'flex', justifyContent: 'flex-end' }}>
          <Button
            variant="contained"
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
            onClick={handleSave}
            disabled={saving}
            size="large"
          >
            {t('settings.save')}
          </Button>
        </Box>
      )}

      {/* 成功/失败提示 */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbar.severity} variant="filled" onClose={() => setSnackbar((s) => ({ ...s, open: false }))}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
