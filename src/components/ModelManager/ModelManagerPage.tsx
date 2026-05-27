import { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  IconButton,
  Tooltip,
  TextField,
  CircularProgress,
  ToggleButton,
  ToggleButtonGroup,
  Paper,
  Divider,
  Tabs,
  Tab,
  Badge,
} from '@mui/material';
import {
  Refresh as RefreshIcon,
  ViewList as ListIcon,
  GridView as GridIcon,
  FolderOpen as FolderIcon,
  Info as InfoIcon,
} from '@mui/icons-material';
import StorageIcon from '@mui/icons-material/Storage';
import CloudDownloadIcon from '@mui/icons-material/CloudDownload';
import SettingsIcon from '@mui/icons-material/Settings';
import { open } from '@tauri-apps/plugin-dialog';
import { useModelStore } from '../../store/useModelStore';
import { useDownloadStore } from '../../store/useDownloadStore';
import { useI18n } from '../../i18n';
import ModelList from './ModelList';
import ModelGrid from './ModelGrid';
import ModelConfigPanel from './ModelConfigPanel';
import ModelDetailDialog from './ModelDetailDialog';
import RuntimeManageTab from './RuntimeManageTab';
import OnlineDownloadTab from './OnlineDownloadTab';
import type { ModelInfo } from '../../types/model';

const CONFIG_PANEL_WIDTH = 480;

interface TabPanelProps {
  children?: React.ReactNode;
  value: number;
  index: number;
}

function TabPanel({ children, value, index }: TabPanelProps) {
  return (
    <Box
      role="tabpanel"
      hidden={value !== index}
      sx={{
        flex: 1,
        overflow: 'hidden',
        display: value === index ? 'flex' : 'none',
        flexDirection: 'column',
      }}
    >
      {value === index && children}
    </Box>
  );
}

export default function ModelManagerPage() {
  const models = useModelStore((s) => s.models);
  const selectedModel = useModelStore((s) => s.selectedModel);
  const modelsDir = useModelStore((s) => s.modelsDir);
  const viewMode = useModelStore((s) => s.viewMode);
  const isScanning = useModelStore((s) => s.isScanning);
  const setModelsDir = useModelStore((s) => s.setModelsDir);
  const setViewMode = useModelStore((s) => s.setViewMode);
  const scanModels = useModelStore((s) => s.scanModels);
  const selectModel = useModelStore((s) => s.selectModel);
  const t = useI18n((s) => s.t);

  const downloadTasks = useDownloadStore((s) => s.downloadTasks);
  const initListeners = useDownloadStore((s) => s.initListeners);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailModel, setDetailModel] = useState<ModelInfo | null>(null);
  const [tabValue, setTabValue] = useState(0);

  const activeDownloadCount = downloadTasks.filter(
    (t) => t.status === 'downloading' || t.status === 'paused'
  ).length;

  // 组件 mount 时自动扫描本地模型
  useEffect(() => {
    if (modelsDir) {
      scanModels();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 初始化下载事件监听
  useEffect(() => {
    let unlisten: (() => void) | null = null;
    initListeners().then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  }, [initListeners]);

  const handleDoubleClick = (model: ModelInfo) => {
    setDetailModel(model);
    setDetailOpen(true);
  };

  const handleRefresh = () => {
    scanModels();
  };

  const handleSelectDir = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: '选择模型目录',
      });
      if (selected) {
        setModelsDir(selected as string);
        scanModels();
      }
    } catch (e) {
      console.error('选择目录失败', e);
    }
  };

  const handleRunModel = () => {
    // TODO: 实现运行模型功能
  };

  const handleConfigModel = () => {
    // TODO: 实现配置模型功能
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Tab 切换栏 */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider', flexShrink: 0 }}>
        <Tabs
          value={tabValue}
          onChange={(_, newValue) => {
            setTabValue(newValue);
            // 切换到本地模型 tab 时自动刷新
            if (newValue === 0 && modelsDir) {
              scanModels();
            }
          }}
          sx={{
            '& .MuiTab-root': {
              textTransform: 'none',
              minHeight: 48,
            },
          }}
        >
          <Tab
            icon={<StorageIcon sx={{ fontSize: 18 }} />}
            iconPosition="start"
            label={t('models.tab.local')}
          />
          <Tab
            icon={
              <Badge
                badgeContent={activeDownloadCount}
                color="primary"
                invisible={activeDownloadCount === 0}
              >
                <CloudDownloadIcon sx={{ fontSize: 18 }} />
              </Badge>
            }
            iconPosition="start"
            label={t('models.tab.online')}
          />
          <Tab
            icon={<SettingsIcon sx={{ fontSize: 18 }} />}
            iconPosition="start"
            label={t('models.tab.backend')}
          />
        </Tabs>
      </Box>

      {/* Tab 0: 本地模型 */}
      <TabPanel value={tabValue} index={0}>
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
          {/* 本地模型工具栏 */}
          <Paper
            elevation={0}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              px: 2,
              py: 1,
              borderBottom: 1,
              borderColor: 'divider',
              flexShrink: 0,
            }}
          >
            <Tooltip title={t('models.selectDir')}>
              <IconButton onClick={handleSelectDir} size="small">
                <FolderIcon color="action" />
              </IconButton>
            </Tooltip>

            <TextField
              size="small"
              placeholder={t('models.dirPlaceholder')}
              value={modelsDir}
              onChange={(e) => setModelsDir(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleRefresh()}
              sx={{ flex: 1 }}
            />

            <Tooltip title={t('models.scanTooltip')}>
              <span>
                <IconButton onClick={handleRefresh} disabled={isScanning || !modelsDir} size="small">
                  {isScanning ? <CircularProgress size={18} /> : <RefreshIcon />}
                </IconButton>
              </span>
            </Tooltip>

            <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />

            <ToggleButtonGroup
              size="small"
              value={viewMode}
              exclusive
              onChange={(_, v) => v && setViewMode(v)}
            >
              <ToggleButton value="list">
                <Tooltip title={t('models.listView')}>
                  <ListIcon fontSize="small" />
                </Tooltip>
              </ToggleButton>
              <ToggleButton value="grid">
                <Tooltip title={t('models.gridView')}>
                  <GridIcon fontSize="small" />
                </Tooltip>
              </ToggleButton>
            </ToggleButtonGroup>

            <Typography variant="caption" color="text.secondary" sx={{ ml: 1, whiteSpace: 'nowrap' }}>
              {models.length} {t('models.modelCount')}
            </Typography>
          </Paper>

          {/* 本地模型主体 */}
          <Box sx={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
            {/* 模型列表/网格 */}
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              {viewMode === 'list' ? (
                <ModelList
                  models={models}
                  selectedModel={selectedModel}
                  onSelect={selectModel}
                  onDoubleClick={handleDoubleClick}
                  onRunModel={handleRunModel}
                  onConfigModel={handleConfigModel}
                  isServerRunning={false}
                />
              ) : (
                <ModelGrid
                  models={models}
                  selectedModel={selectedModel}
                  onSelect={selectModel}
                  onDoubleClick={handleDoubleClick}
                  onRunModel={handleRunModel}
                  onConfigModel={handleConfigModel}
                  isServerRunning={false}
                />
              )}
            </Box>

            {/* 右侧配置面板 */}
            {selectedModel && (
              <>
                <Divider orientation="vertical" flexItem />
                <Box
                  sx={{
                    width: CONFIG_PANEL_WIDTH,
                    flexShrink: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                  }}
                >
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      px: 1,
                      py: 0.5,
                      borderBottom: 1,
                      borderColor: 'divider',
                    }}
                  >
                    <Tooltip title={t('models.viewDetail')}>
                      <IconButton
                        size="small"
                        onClick={() => {
                          setDetailModel(selectedModel);
                          setDetailOpen(true);
                        }}
                      >
                        <InfoIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Box>
                  <ModelConfigPanel model={selectedModel} />
                </Box>
              </>
            )}
          </Box>
        </Box>
      </TabPanel>

      {/* Tab 1: 在线下载 */}
      <TabPanel value={tabValue} index={1}>
        <OnlineDownloadTab />
      </TabPanel>

      {/* Tab 2: 后端管理 */}
      <TabPanel value={tabValue} index={2}>
        <RuntimeManageTab />
      </TabPanel>

      {/* 详情弹窗 */}
      <ModelDetailDialog
        model={detailModel}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
      />
    </Box>
  );
}
