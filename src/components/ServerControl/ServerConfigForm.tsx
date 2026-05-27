import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Grid,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Switch,
  FormControlLabel,
  Typography,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Slider,
  Tooltip,
  CircularProgress,
  Chip,
  Checkbox,
  Autocomplete,
  Button,
  Snackbar,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import HelpOutlineIcon from '@mui/icons-material/HelpOutlineOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import SaveIcon from '@mui/icons-material/Save';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import IconButton from '@mui/material/IconButton';
import { useServerStore } from '../../store/useServerStore';
import { useModelStore } from '../../store/useModelStore';
import type { ServerConfig } from '../../types/server';
import type { ModelProfile } from '../../types/model';
import { scanModels } from '../../services/server';
import type { ModelInfo } from '../../types/model';
import type { AppSettings } from '../../types/settings';
import { invoke } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-dialog';
import { useI18n } from '../../i18n';

// ── 辅助组件 ────────────────────────────────────────────────

function ParamLabel({ label, tip }: { label: string; tip?: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
      <Typography variant="body2" component="span">
        {label}
      </Typography>
      {tip && (
        <Tooltip title={tip} arrow placement="top">
          <HelpOutlineIcon sx={{ fontSize: 14, opacity: 0.5, cursor: 'help' }} />
        </Tooltip>
      )}
    </Box>
  );
}

function SliderField({
  label,
  tip,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  tip?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
        <ParamLabel label={label} tip={tip} />
        <Typography variant="caption" sx={{ fontFamily: 'monospace', minWidth: 40, textAlign: 'right' }}>
          {value}
        </Typography>
      </Box>
      <Slider
        value={value}
        min={min}
        max={max}
        step={step}
        size="small"
        onChange={(_, v) => onChange(v as number)}
        valueLabelDisplay="auto"
      />
    </Box>
  );
}

const KV_CACHE_OPTIONS = ['f16', 'q8_0', 'q4_0', 'q4_1', 'iq4_nl', 'q5_0', 'q5_1'];

// ── 主组件 ──────────────────────────────────────────────────

export default function ServerConfigForm() {
  const config = useServerStore((s) => s.config);
  const backends = useServerStore((s) => s.backends);
  const updateConfig = useServerStore((s) => s.updateConfig);
  const refreshBackends = useServerStore((s) => s.refreshBackends);
  const backendRefreshTrigger = useServerStore((s) => s.backendRefreshTrigger);
  const t = useI18n((s) => s.t);

  const [models, setModels] = useState<ModelInfo[]>([]);
  const [mmprojFiles, setMmprojFiles] = useState<ModelInfo[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [backendsLoading, setBackendsLoading] = useState(false);
  const [modelsDir, setModelsDir] = useState('');
  const [initialized, setInitialized] = useState(false);

  // ── 模型配置保存/加载状态 ──
  const profiles = useModelStore((s) => s.profiles);
  const saveProfile = useModelStore((s) => s.saveProfile);
  const setModelsDirStore = useModelStore((s) => s.setModelsDir);
  const [aiOptSnack, setAiOptSnack] = useState(false);
  const [saveSnack, setSaveSnack] = useState(false);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [configName, setConfigName] = useState('');

  const handleChange = useCallback(
    <K extends keyof ServerConfig>(key: K, value: ServerConfig[K]) => {
      updateConfig({ [key]: value });
    },
    [updateConfig]
  );

  // 浏览选择 llama-server 可执行文件
  const handleBrowseBackend = useCallback(async () => {
    try {
      const selected = await open({
        title: t('serverConfig.browseBackendTitle'),
        filters: [
          { name: 'Executable', extensions: ['exe'] },
          { name: 'All Files', extensions: ['*'] },
        ],
        multiple: false,
        directory: false,
      });
      if (selected && typeof selected === 'string') {
        handleChange('backendPath', selected);
      }
    } catch (e) {
      console.error('Failed to browse backend path (handleBrowseBackend)', e);
    }
  }, [handleChange, t]);

  // ── 打开保存命名对话框 ──
  const handleOpenSaveDialog = useCallback(() => {
    const c = useServerStore.getState().config;
    const defaultName = c.modelPath.split(/[\\/]/).pop() || '我的配置';
    setConfigName(defaultName);
    setSaveDialogOpen(true);
  }, []);

  // ── 按名称保存当前配置到 ModelProfile ──
  const handleSaveConfigWithName = useCallback(async () => {
    const c = useServerStore.getState().config;
    const name = configName.trim() || c.modelPath.split(/[\\/]/).pop() || '未命名配置';
    const profile: ModelProfile = {
      name,
      modelPath: c.modelPath,
      backendPath: c.backendPath,
      host: c.host,
      port: c.port,
      gpuLayers: c.gpuLayers,
      contextSize: c.contextSize,
      threads: c.threads,
      threadsBatch: c.batchThreads,
      batchSize: c.batchSize,
      ubatchSize: c.ubatchSize,
      parallel: c.parallel,
      flashAttention: c.flashAttention,
      mmap: c.mmap,
      mlock: c.mlock,
      continuousBatching: c.contBatching,
      cacheTypeK: c.cacheTypeK,
      cacheTypeV: c.cacheTypeV,
      splitMode: c.splitMode,
      tensorSplit: c.tensorSplit,
      mainGpu: c.mainGpu,
      temperature: c.temperature,
      topK: c.topK,
      topP: c.topP,
      minP: c.minP,
      repeatPenalty: c.repeatPenalty,
      seed: c.seed,
      mtpEnabled: c.specType === 'draft-mtp',
      mtpDraftNMax: c.specDraftNMax,
      noWarmup: c.noWarmup,
      noMmap: c.noMmap,
      embeddings: c.embeddings,
      metrics: c.metrics,
      slots: c.slots,
      keep: c.keep,
      nPredict: c.nPredict,
      chatTemplate: c.chatTemplate,
      enableThinking: c.enableThinking,
      jinja: c.jinja,
      multimodalEnabled: c.multimodalEnabled,
      mmprojPath: c.mmprojPath,
      customArgs: [...c.customArgs],
      extraArgs: c.extraArgs,
    };
    try {
      await saveProfile(profile);
      setSaveDialogOpen(false);
      setSaveSnack(true);
    } catch (e) {
      console.error('保存模型配置失败', e);
    }
  }, [saveProfile, configName]);

  // 加载模型列表
  const handleScanModels = useCallback(async (dir?: string) => {
    const scanDir = (dir ?? modelsDir).trim();
    if (!scanDir) return;
    setModelsLoading(true);
    try {
      const list = await scanModels(scanDir);
      setModels(list);
    } catch (e) {
      console.error('Failed to scan models', e);
      setModels([]);
    } finally {
      setModelsLoading(false);
    }
  }, [modelsDir]);

  // ── 加载 ModelProfile 到当前配置 ──
  const handleLoadConfig = useCallback((profile: ModelProfile) => {
    const updates: Partial<ServerConfig> = {
      backendPath: profile.backendPath,
      modelPath: profile.modelPath,
      host: profile.host,
      port: profile.port,
      gpuLayers: profile.gpuLayers,
      contextSize: profile.contextSize,
      threads: profile.threads,
      batchSize: profile.batchSize,
      flashAttention: profile.flashAttention,
      mmap: profile.mmap,
      contBatching: profile.continuousBatching,
      splitMode: profile.splitMode,
      tensorSplit: profile.tensorSplit,
      mainGpu: profile.mainGpu,
      ubatchSize: profile.ubatchSize,
      parallel: profile.parallel,
      batchThreads: profile.threadsBatch,
      mlock: profile.mlock,
      temperature: profile.temperature,
      topP: profile.topP,
      topK: profile.topK,
      minP: profile.minP,
      repeatPenalty: profile.repeatPenalty,
      seed: profile.seed,
      cacheTypeK: profile.cacheTypeK,
      cacheTypeV: profile.cacheTypeV,
      specType: profile.mtpEnabled ? 'draft-mtp' : 'none',
      specDraftNMax: profile.mtpDraftNMax,
      noWarmup: profile.noWarmup,
      noMmap: profile.noMmap,
      embeddings: profile.embeddings,
      metrics: profile.metrics,
      slots: profile.slots,
      keep: profile.keep,
      nPredict: profile.nPredict,
      chatTemplate: profile.chatTemplate,
      enableThinking: profile.enableThinking,
      jinja: profile.jinja,
      multimodalEnabled: profile.multimodalEnabled,
      mmprojPath: profile.mmprojPath,
      customArgs: [...profile.customArgs],
      extraArgs: profile.extraArgs,
    };
    updateConfig(updates);

    // 自动扫描加载的模型所在目录，使其出现在下拉列表中
    const sep = profile.modelPath.includes('\\') ? '\\' : '/';
    const parts = profile.modelPath.split(sep);
    parts.pop();
    const modelDir = parts.join(sep);
    if (modelDir && modelDir !== modelsDir) {
      setModelsDir(modelDir);
      setModelsDirStore(modelDir);
      handleScanModels(modelDir);
    } else if (modelDir) {
      handleScanModels(modelDir);
    }
  }, [updateConfig, modelsDir, handleScanModels]);

  // 选择模型目录
  const handleBrowseModelDir = useCallback(async () => {
    try {
      const selected = await open({
        title: t('serverConfig.browseModelDirTitle'),
        directory: true,
        multiple: false,
      });
      if (selected && typeof selected === 'string') {
        setModelsDir(selected);
        handleScanModels(selected);
      }
    } catch (e) {
      console.error('Failed to browse model directory', e);
    }
  }, [t, handleScanModels]);

  // 刷新后端列表
  const handleRefreshBackends = useCallback(async () => {
    setBackendsLoading(true);
    try {
      await refreshBackends();
    } finally {
      setBackendsLoading(false);
    }
  }, [refreshBackends]);

  // 监听后端列表刷新触发器
  useEffect(() => {
    if (backendRefreshTrigger > 0) {
      handleRefreshBackends();
    }
  }, [backendRefreshTrigger]);

  // 初始化：加载设置、后端和模型
  useEffect(() => {
    if (initialized) return;
    setInitialized(true);

    (async () => {
      let settingsModelsDir = '';
      try {
        const settings = await invoke<AppSettings>('get_settings');
        if (settings.modelsDir) {
          settingsModelsDir = settings.modelsDir;
          setModelsDir(settings.modelsDir);
        }
        // 应用全局开发者开关默认值
        if (settings.embeddings !== undefined) {
          updateConfig({ embeddings: settings.embeddings });
        }
        if (settings.contBatching !== undefined) {
          updateConfig({ contBatching: settings.contBatching });
        }
        if (settings.cpuMoE !== undefined) {
          updateConfig({ cpuMoE: settings.cpuMoE });
        }
        if (settings.verbose !== undefined) {
          updateConfig({ verbose: settings.verbose });
        }
      } catch (e) {
        console.error('Failed to load settings modelsDir', e);
      }

      setBackendsLoading(true);
      try {
        await refreshBackends();
      } finally {
        setBackendsLoading(false);
      }

      if (settingsModelsDir) {
        setModelsLoading(true);
        try {
          const list = await scanModels(settingsModelsDir);
          setModels(list);
        } catch {
          // 静默
        } finally {
          setModelsLoading(false);
        }
      } else if (config.modelPath) {
        const sep = config.modelPath.includes('\\') ? '\\' : '/';
        const parts = config.modelPath.split(sep);
        parts.pop();
        const inferred = parts.join(sep);
        if (inferred) {
          setModelsDir(inferred);
          setModelsLoading(true);
          try {
            const list = await scanModels(inferred);
            setModels(list);
          } catch (e) {
            console.error('Failed to scan models (init, settingsModelsDir)', e);
          } finally {
            setModelsLoading(false);
          }
        }
      }
    })();
  }, []);

  const showAdvanced = config.showAdvanced ?? false;

  return (
    <Box sx={{ overflow: 'auto' }}>
      {/* ══════════════════════════════════════
          加载模型配置
      ══════════════════════════════════════ */}
      <Accordion disableGutters>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography sx={{ fontWeight: 600 }}>{t('serverConfig.loadConfig')}</Typography>
        </AccordionSummary>
        <AccordionDetails>
          {profiles.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              {t('serverConfig.noSavedConfigs')}
            </Typography>
          ) : (
            profiles.map((p) => (
              <Box
                key={p.name + p.modelPath + p.backendPath}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  mb: 1,
                  p: 1.5,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1,
                }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>
                    {p.name || p.modelPath.split(/[\\/]/).pop() || t('common.unknown')}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                    {p.modelPath.split(/[\\/]/).pop() || p.modelPath}
                  </Typography>
                  <Typography variant="caption" color="text.disabled" noWrap sx={{ display: 'block' }}>
                    {p.backendPath || t('common.no')} · {p.contextSize} ctx · GPU {p.gpuLayers === -1 ? t('modelConfig.gpuLayersAll') : p.gpuLayers}层
                  </Typography>
                </Box>
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<PlayArrowIcon />}
                  onClick={() => handleLoadConfig(p)}
                >
                  {t('common.load')}
                </Button>
              </Box>
            ))
          )}
        </AccordionDetails>
      </Accordion>

      {/* ══════════════════════════════════════
          基础设置（默认展开）
      ══════════════════════════════════════ */}
      <Accordion defaultExpanded disableGutters>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography sx={{ fontWeight: 600 }}>{t('serverConfig.basic')}</Typography>
        </AccordionSummary>
        <AccordionDetails>
          {/* AI 优化按钮 */}
          <Button
            variant="outlined"
            fullWidth
            sx={{
              mb: 2,
              py: 1.5,
              borderWidth: 2,
              borderStyle: 'dashed',
              borderColor: 'secondary.main',
              color: 'secondary.main',
              '&:hover': {
                borderWidth: 2,
                bgcolor: 'secondary.main',
                color: 'secondary.contrastText',
              },
              fontWeight: 600,
              gap: 1,
            }}
            startIcon={<AutoAwesomeIcon />}
            onClick={() => setAiOptSnack(true)}
          >
            {t('serverConfig.aiOptimization')}
          </Button>

          <Grid container spacing={2}>
            {/* 模型选择下拉（基础设置第一位） */}
            <Grid size={{ xs: 12 }}>
              <FormControl fullWidth size="small">
                <InputLabel>{t('serverConfig.selectModel')}</InputLabel>
                <Select
                  value={models.some((m) => m.path === config.modelPath) ? config.modelPath : config.modelPath || ''}
                  label={t('serverConfig.selectModel')}
                  onChange={(e) => {
                    if (e.target.value) handleChange('modelPath', e.target.value);
                  }}
                >
                  {models.map((m) => (
                    <MenuItem key={m.path} value={m.path}>
                      <Box sx={{ width: '100%' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Typography variant="body2" noWrap sx={{ maxWidth: 300 }}>{m.filename}</Typography>
                          <Box sx={{ display: 'flex', gap: 0.5, ml: 1, flexShrink: 0 }}>
                            {m.quantization && (
                              <Chip label={m.quantization} size="small" color="primary" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
                            )}
                            <Typography variant="caption" color="text.secondary">{m.sizeDisplay}</Typography>
                          </Box>
                        </Box>
                        {m.architecture && (
                          <Typography variant="caption" color="text.secondary">{m.architecture}</Typography>
                        )}
                      </Box>
                    </MenuItem>
                  ))}
                  {models.length === 0 && (
                    <MenuItem value="" disabled>{t('serverConfig.pleaseScanModelDir')}</MenuItem>
                  )}
                </Select>
              </FormControl>
            </Grid>

            {/* 合并后运行库字段：Autocomplete + 浏览 + 刷新 */}
            <Grid size={{ xs: 12 }}>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                <Autocomplete
                  fullWidth
                  size="small"
                  freeSolo
                  options={backends.filter((b) => b.exists)}
                  inputValue={config.backendPath}
                  onInputChange={(_, v, reason) => {
                    if (reason !== 'reset') handleChange('backendPath', v);
                  }}
                  onChange={(_, v) => {
                    if (v && typeof v !== 'string') {
                      handleChange('backendPath', v.path);
                    }
                  }}
                  getOptionLabel={(option) => (typeof option === 'string' ? option : option.path) || ''}
                  renderOption={(props, option) => {
                    const { key, ...rest } = props;
                    return (
                      <Box component="li" key={key} {...rest}>
                        <Box>
                          <Typography variant="body2">{option.name || option.path.split(/[\\/]/).pop()}</Typography>
                          {option.version && (
                            <Typography variant="caption" color="text.secondary">
                              {option.version}
                            </Typography>
                          )}
                          <Typography variant="caption" color="text.disabled" sx={{ ml: 1 }}>
                            {option.path}
                          </Typography>
                        </Box>
                      </Box>
                    );
                  }}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label={t('serverConfig.backendProgram')}
                      placeholder={t('serverConfig.backendPathPlaceholder')}
                      helperText={t('serverConfig.backendPathHelper')}
                    />
                  )}
                />
                <Tooltip title={t('serverConfig.browseBackend')}>
                  <IconButton size="small" onClick={handleBrowseBackend} sx={{ mt: 0.5 }}>
                    <FolderOpenIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title={t('serverConfig.rescanBackends')}>
                  <IconButton size="small" onClick={handleRefreshBackends} disabled={backendsLoading} sx={{ mt: 0.5 }}>
                    {backendsLoading ? <CircularProgress size={16} /> : <RefreshIcon fontSize="small" />}
                  </IconButton>
                </Tooltip>
              </Box>
            </Grid>

            {/* 模型目录 + 扫描 */}
            <Grid size={{ xs: 12 }}>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                <TextField
                  fullWidth
                  size="small"
                  label={t('serverConfig.modelsDir')}
                  value={modelsDir}
                  onChange={(e) => setModelsDir(e.target.value)}
                  placeholder={t('serverConfig.modelsDirPlaceholder')}
                  helperText={t('serverConfig.modelsDirHelper')}
                />
                <Tooltip title={t('serverConfig.scanModelsDir')}>
                  <IconButton size="small" onClick={() => handleScanModels()} disabled={modelsLoading || !modelsDir} sx={{ mt: 0.5 }}>
                    {modelsLoading ? <CircularProgress size={16} /> : <RefreshIcon fontSize="small" />}
                  </IconButton>
                </Tooltip>
                <Tooltip title={t('serverConfig.browseModelDirTitle')}>
                  <IconButton size="small" onClick={handleBrowseModelDir} sx={{ mt: 0.5 }}>
                    <FolderOpenIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
            </Grid>

            {/* 端口 & 绑定地址 */}
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                size="small"
                label={t('serverConfig.host')}
                value={config.host}
                onChange={(e) => handleChange('host', e.target.value)}
                helperText={t('serverConfig.hostDefault')}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label={t('serverConfig.port')}
                value={config.port}
                onChange={(e) => handleChange('port', Number(e.target.value))}
                slotProps={{ input: { inputProps: { min: 1, max: 65535 } } }}
                helperText={t('serverConfig.portDefault')}
              />
            </Grid>

            {/* GPU 层数 */}
            <Grid size={{ xs: 12 }}>
              <SliderField
                label={t('serverConfig.gpuLayers')}
                tip={t('serverConfig.gpuLayersTip')}
                value={config.gpuLayers}
                min={-1}
                max={999}
                step={1}
                onChange={(v) => handleChange('gpuLayers', v)}
              />
            </Grid>

            {/* 上下文长度 */}
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label={t('serverConfig.contextLen')}
                value={config.contextSize}
                onChange={(e) => handleChange('contextSize', Number(e.target.value))}
                slotProps={{ input: { inputProps: { min: 512, max: 262144 } } }}
                helperText={t('serverConfig.contextRange')}
              />
            </Grid>

            {/* 批处理大小 */}
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label={t('serverConfig.batchSize')}
                value={config.batchSize}
                onChange={(e) => handleChange('batchSize', Number(e.target.value))}
                helperText={t('serverConfig.batchSizeDefault')}
              />
            </Grid>

            {/* 线程数 */}
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label={t('serverConfig.threadsLabel')}
                value={config.threads}
                onChange={(e) => handleChange('threads', Number(e.target.value))}
                slotProps={{ input: { inputProps: { min: 1 } } }}
                helperText={t('serverConfig.threadsHelper')}
              />
            </Grid>

            {/* 并行槽位 */}
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label={t('serverConfig.parallel')}
                value={config.parallel}
                onChange={(e) => handleChange('parallel', Number(e.target.value))}
                slotProps={{ input: { inputProps: { min: 1 } } }}
                helperText={t('serverConfig.parallelHelper')}
              />
            </Grid>

            {/* Flash Attention */}
            <Grid size={{ xs: 6 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={config.flashAttention}
                    onChange={(e) => handleChange('flashAttention', e.target.checked)}
                  />
                }
                label={
                  <ParamLabel
                    label={t('serverConfig.flashAttn')}
                    tip={t('serverConfig.flashAttnTip')}
                  />
                }
              />
            </Grid>

            {/* 跳过预热 */}
            <Grid size={{ xs: 6 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={config.noWarmup ?? false}
                    onChange={(e) => handleChange('noWarmup', e.target.checked)}
                  />
                }
                label={
                  <ParamLabel
                    label={t('serverConfig.noWarmup')}
                    tip={t('serverConfig.noWarmupTip')}
                  />
                }
              />
            </Grid>

            {/* 物理批处理大小 */}
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label={t('serverConfig.ubatchSize')}
                value={config.ubatchSize}
                onChange={(e) => handleChange('ubatchSize', Number(e.target.value))}
                helperText={t('serverConfig.ubatchSizeDefault')}
              />
            </Grid>
          </Grid>

          {/* 保存模型配置按钮 */}
          <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              variant="contained"
              size="small"
              startIcon={<SaveIcon />}
              onClick={handleOpenSaveDialog}
              disabled={!config.modelPath}
            >
              {t('serverConfig.saveConfig')}
            </Button>
          </Box>
        </AccordionDetails>
      </Accordion>

      {/* ══════════════════════════════════════
          GPU 与内存
      ══════════════════════════════════════ */}
      <Accordion disableGutters>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography sx={{ fontWeight: 600 }}>{t('serverConfig.gpuMemory')}</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Grid container spacing={2}>
            {/* Memory Lock */}
            <Grid size={{ xs: 6 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={config.mlock}
                    onChange={(e) => handleChange('mlock', e.target.checked)}
                  />
                }
                label={
                  <ParamLabel
                    label={t('serverConfig.mlock')}
                    tip={t('serverConfig.mlockTip')}
                  />
                }
              />
            </Grid>

            {/* No Memory Map */}
            <Grid size={{ xs: 6 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={config.noMmap ?? false}
                    onChange={(e) => handleChange('noMmap', e.target.checked)}
                  />
                }
                label={
                  <ParamLabel
                    label={t('serverConfig.noMmap')}
                    tip={t('serverConfig.noMmapTip')}
                  />
                }
              />
            </Grid>

            {/* 连续批处理 */}
            <Grid size={{ xs: 6 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={config.contBatching}
                    onChange={(e) => handleChange('contBatching', e.target.checked)}
                  />
                }
                label={
                  <ParamLabel
                    label={t('serverConfig.contBatching')}
                    tip={t('serverConfig.contBatchingTip')}
                  />
                }
              />
            </Grid>
          </Grid>
        </AccordionDetails>
      </Accordion>

      {/* ══════════════════════════════════════
          MTP 推测解码
      ══════════════════════════════════════ */}
      <Accordion disableGutters>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography sx={{ fontWeight: 600 }}>{t('serverConfig.mtpTitle')}</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Grid container spacing={2}>
            {/* 推测解码类型 */}
            <Grid size={{ xs: 6 }}>
              <FormControl fullWidth size="small">
                <InputLabel>{t('serverConfig.specType')}</InputLabel>
                <Select
                  value={config.specType ?? 'none'}
                  label={t('serverConfig.specType')}
                  onChange={(e) => handleChange('specType', e.target.value)}
                >
                  <MenuItem value="none">{t('serverConfig.specNone')}</MenuItem>
                  <MenuItem value="draft-mtp">{t('serverConfig.specDraftMtp')}</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            {/* 最大草稿 token 数（仅推测解码启用时有意义） */}
            <Grid size={{ xs: 6 }}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label={t('serverConfig.specDraftNMax')}
                value={config.specDraftNMax ?? 2}
                onChange={(e) => handleChange('specDraftNMax', Number(e.target.value))}
                disabled={(config.specType ?? 'none') === 'none'}
                slotProps={{ input: { inputProps: { min: 1, max: 16 } } }}
                helperText={t('serverConfig.specDraftNMaxHelper')}
              />
            </Grid>
          </Grid>
        </AccordionDetails>
      </Accordion>

      {/* ══════════════════════════════════════
          KV Cache 设置
      ══════════════════════════════════════ */}
      <Accordion disableGutters>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography sx={{ fontWeight: 600 }}>{t('serverConfig.kvCache')}</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Grid container spacing={2}>
            {/* K 缓存类型 */}
            <Grid size={{ xs: 6 }}>
              <FormControl fullWidth size="small">
                <InputLabel>{t('serverConfig.cacheTypeK')}</InputLabel>
                <Select
                  value={config.cacheTypeK ?? 'f16'}
                  label={t('serverConfig.cacheTypeK')}
                  onChange={(e) => handleChange('cacheTypeK', e.target.value)}
                >
                  {KV_CACHE_OPTIONS.map((opt) => (
                    <MenuItem key={opt} value={opt}>{opt}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            {/* V 缓存类型 */}
            <Grid size={{ xs: 6 }}>
              <FormControl fullWidth size="small">
                <InputLabel>{t('serverConfig.cacheTypeV')}</InputLabel>
                <Select
                  value={config.cacheTypeV ?? 'f16'}
                  label={t('serverConfig.cacheTypeV')}
                  onChange={(e) => handleChange('cacheTypeV', e.target.value)}
                >
                  {KV_CACHE_OPTIONS.map((opt) => (
                    <MenuItem key={opt} value={opt}>{opt}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Typography variant="caption" color="text.secondary">
                {t('serverConfig.kvCacheHint')}
              </Typography>
            </Grid>
          </Grid>
        </AccordionDetails>
      </Accordion>

      {/* ══════════════════════════════════════
          显示高级选项 开关
      ══════════════════════════════════════ */}
      <Box sx={{ px: 2, py: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
        <FormControlLabel
          control={
            <Checkbox
              checked={showAdvanced}
              onChange={(e) => handleChange('showAdvanced', e.target.checked)}
              size="small"
            />
          }
          label={
            <Typography variant="body2" color="text.secondary">
              {t('serverConfig.showAdvanced')}
            </Typography>
          }
        />
      </Box>

      {/* ══════════════════════════════════════
          高级选项（勾选后显示）
      ══════════════════════════════════════ */}
      {showAdvanced && (
        <>
          {/* 采样参数 */}
          <Accordion disableGutters>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography sx={{ fontWeight: 600 }}>{t('serverConfig.sampling')}</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12 }}>
                  <SliderField
                    label={t('serverConfig.temperature')}
                    tip={t('serverConfig.temperatureTip')}
                    value={config.temperature}
                    min={0}
                    max={2}
                    step={0.05}
                    onChange={(v) => handleChange('temperature', v)}
                  />
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <SliderField
                    label={t('serverConfig.topP')}
                    tip={t('serverConfig.topPTip')}
                    value={config.topP}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={(v) => handleChange('topP', v)}
                  />
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <TextField
                    fullWidth
                    size="small"
                    type="number"
                    label={t('serverConfig.topK')}
                    value={config.topK}
                    onChange={(e) => handleChange('topK', Number(e.target.value))}
                    slotProps={{ input: { inputProps: { min: 0, max: 200 } } }}
                    helperText={t('serverConfig.topKHelper')}
                  />
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <TextField
                    fullWidth
                    size="small"
                    type="number"
                    label={t('serverConfig.seed')}
                    value={config.seed}
                    onChange={(e) => handleChange('seed', Number(e.target.value))}
                    helperText={t('serverConfig.seedHelper')}
                  />
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <SliderField
                    label={t('serverConfig.minP')}
                    tip={t('serverConfig.minPTip')}
                    value={config.minP}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={(v) => handleChange('minP', v)}
                  />
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <SliderField
                    label={t('serverConfig.repeatPenalty')}
                    tip={t('serverConfig.repeatPenaltyTip')}
                    value={config.repeatPenalty}
                    min={0.5}
                    max={2}
                    step={0.05}
                    onChange={(v) => handleChange('repeatPenalty', v)}
                  />
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <SliderField
                    label={t('serverConfig.presencePenalty')}
                    tip={t('serverConfig.presencePenaltyTip')}
                    value={config.presencePenalty}
                    min={-2}
                    max={2}
                    step={0.1}
                    onChange={(v) => handleChange('presencePenalty', v)}
                  />
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <SliderField
                    label={t('serverConfig.frequencyPenalty')}
                    tip={t('serverConfig.frequencyPenaltyTip')}
                    value={config.frequencyPenalty}
                    min={-2}
                    max={2}
                    step={0.1}
                    onChange={(v) => handleChange('frequencyPenalty', v)}
                  />
                </Grid>
                <Grid size={{ xs: 4 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>{t('serverConfig.mirostat')}</InputLabel>
                    <Select
                      value={config.mirostat}
                      label={t('serverConfig.mirostat')}
                      onChange={(e) => handleChange('mirostat', Number(e.target.value))}
                    >
                      <MenuItem value={0}>{t('serverConfig.mirostatDisabled')}</MenuItem>
                      <MenuItem value={1}>{t('serverConfig.mirostat1')}</MenuItem>
                      <MenuItem value={2}>{t('serverConfig.mirostat2')}</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                {config.mirostat !== 0 && (
                  <>
                    <Grid size={{ xs: 4 }}>
                      <TextField
                        fullWidth
                        size="small"
                        type="number"
                        label={t('serverConfig.mirostatLr')}
                        value={config.mirostatLr}
                        onChange={(e) => handleChange('mirostatLr', Number(e.target.value))}
                        helperText={t('serverConfig.mirostatLrHelper')}
                      />
                    </Grid>
                    <Grid size={{ xs: 4 }}>
                      <TextField
                        fullWidth
                        size="small"
                        type="number"
                        label={t('serverConfig.mirostatEnt')}
                        value={config.mirostatEnt}
                        onChange={(e) => handleChange('mirostatEnt', Number(e.target.value))}
                        helperText={t('serverConfig.mirostatEntHelper')}
                      />
                    </Grid>
                  </>
                )}
              </Grid>
            </AccordionDetails>
          </Accordion>

          {/* 模板与思维 */}
          <Accordion disableGutters>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography sx={{ fontWeight: 600 }}>{t('serverConfig.template')}</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12 }}>
                  <TextField
                    fullWidth
                    size="small"
                    label={t('serverConfig.chatTemplate')}
                    value={config.chatTemplate ?? ''}
                    onChange={(e) => handleChange('chatTemplate', e.target.value || null)}
                    placeholder={t('serverConfig.chatTemplatePlaceholder')}
                    helperText={t('serverConfig.chatTemplateHelper')}
                  />
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={config.enableThinking}
                        onChange={(e) => {
                          const v = e.target.checked;
                          handleChange('enableThinking', v);
                          if (v) handleChange('jinja', true);
                        }}
                      />
                    }
                    label={
                      <ParamLabel
                        label={t('serverConfig.enableThinking')}
                        tip={t('serverConfig.enableThinkingTip')}
                      />
                    }
                  />
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={config.jinja}
                        onChange={(e) => handleChange('jinja', e.target.checked)}
                        disabled={config.enableThinking}
                      />
                    }
                    label={
                      <ParamLabel
                        label={t('serverConfig.jinja')}
                        tip={t('serverConfig.jinjaTip')}
                      />
                    }
                  />
                </Grid>
              </Grid>
            </AccordionDetails>
          </Accordion>

          {/* 多模态模型 */}
          <Accordion disableGutters>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography sx={{ fontWeight: 600 }}>{t('serverConfig.multimodal')}</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12 }}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={config.multimodalEnabled}
                        onChange={(e) => {
                          handleChange('multimodalEnabled', e.target.checked);
                          if (e.target.checked && modelsDir) {
                            scanModels(modelsDir).then((list) => {
                              const mmproj = list.filter(
                                (m) => m.filename.toLowerCase().includes('mmproj')
                              );
                              setMmprojFiles(mmproj);
                            }).catch(() => {});
                          } else if (!e.target.checked) {
                            handleChange('mmprojPath', null);
                            setMmprojFiles([]);
                          }
                        }}
                      />
                    }
                    label={
                      <ParamLabel
                        label={t('serverConfig.enableMultimodal')}
                        tip={t('serverConfig.enableMultimodalTip')}
                      />
                    }
                  />
                </Grid>

                {config.multimodalEnabled && (
                  <>
                    <Grid size={{ xs: 12 }}>
                      <FormControl fullWidth size="small">
                        <InputLabel>{t('serverConfig.selectMmproj')}</InputLabel>
                        <Select
                          value={mmprojFiles.some((m) => m.path === config.mmprojPath) ? config.mmprojPath : ''}
                          label={t('serverConfig.selectMmproj')}
                          onChange={(e) => {
                            if (e.target.value) handleChange('mmprojPath', e.target.value);
                          }}
                        >
                          {mmprojFiles.map((m) => (
                            <MenuItem key={m.path} value={m.path}>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                <Typography variant="body2" noWrap sx={{ maxWidth: 280 }}>{m.filename}</Typography>
                                <Typography variant="caption" color="text.secondary">{m.sizeDisplay}</Typography>
                              </Box>
                            </MenuItem>
                          ))}
                          {mmprojFiles.length === 0 && (
                            <MenuItem value="" disabled>{t('serverConfig.noMmprojFound')}</MenuItem>
                          )}
                        </Select>
                      </FormControl>
                    </Grid>
                    <Grid size={{ xs: 12 }}>
                      <TextField
                        fullWidth
                        size="small"
                        label={t('serverConfig.mmprojPath')}
                        value={config.mmprojPath ?? ''}
                        onChange={(e) => handleChange('mmprojPath', e.target.value || null)}
                        placeholder={t('serverConfig.mmprojPathPlaceholder')}
                        helperText={t('serverConfig.mmprojPathHelper')}
                      />
                    </Grid>
                  </>
                )}
              </Grid>
            </AccordionDetails>
          </Accordion>

          {/* 其他高级选项 */}
          <Accordion disableGutters>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography sx={{ fontWeight: 600 }}>{t('serverConfig.advanced')}</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Grid container spacing={2}>
                {/* 多 GPU 并行开关 */}
                <Grid size={{ xs: 12 }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={config.multiGpuEnabled}
                        onChange={(e) => handleChange('multiGpuEnabled', e.target.checked)}
                      />
                    }
                    label={
                      <ParamLabel
                        label={t('serverConfig.enableMultiGpu')}
                        tip={t('serverConfig.enableMultiGpuTip')}
                      />
                    }
                  />
                </Grid>

                {/* 主 GPU（多GPU并行时显示） */}
                {config.multiGpuEnabled && (
                  <Grid size={{ xs: 6 }}>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label={t('serverConfig.mainGpu')}
                      value={config.mainGpu}
                      onChange={(e) => handleChange('mainGpu', Number(e.target.value))}
                      helperText={t('serverConfig.mainGpuHelper')}
                    />
                  </Grid>
                )}

                {/* 分割模式（多GPU并行时显示） */}
                {config.multiGpuEnabled && (
                  <Grid size={{ xs: 6 }}>
                    <FormControl fullWidth size="small">
                      <InputLabel>{t('serverConfig.splitMode')}</InputLabel>
                      <Select
                        value={config.splitMode}
                        label={t('serverConfig.splitMode')}
                        onChange={(e) => handleChange('splitMode', e.target.value)}
                      >
                        <MenuItem value="layer">{t('serverConfig.splitLayer')}</MenuItem>
                        <MenuItem value="row">{t('serverConfig.splitRow')}</MenuItem>
                        <MenuItem value="none">{t('serverConfig.splitNone')}</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                )}

                {/* 张量分割（多GPU并行时显示） */}
                {config.multiGpuEnabled && (
                  <Grid size={{ xs: 12 }}>
                    <TextField
                      fullWidth
                      size="small"
                      label={t('serverConfig.tensorSplit')}
                      value={config.tensorSplit}
                      onChange={(e) => handleChange('tensorSplit', e.target.value)}
                      placeholder={t('serverConfig.tensorSplitPlaceholder')}
                      helperText={t('serverConfig.tensorSplitHelper')}
                    />
                  </Grid>
                )}

                {/* 嵌入、Metrics、Slots */}
                <Grid size={{ xs: 4 }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={config.embeddings}
                        onChange={(e) => handleChange('embeddings', e.target.checked)}
                      />
                    }
                    label={
                      <ParamLabel label={t('serverConfig.embeddings')} tip={t('serverConfig.embeddingsTip')} />
                    }
                  />
                </Grid>
                <Grid size={{ xs: 4 }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={config.metrics}
                        onChange={(e) => handleChange('metrics', e.target.checked)}
                      />
                    }
                    label={
                      <ParamLabel label={t('serverConfig.metrics')} tip={t('serverConfig.metricsTip')} />
                    }
                  />
                </Grid>
                <Grid size={{ xs: 4 }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={config.slots}
                        onChange={(e) => handleChange('slots', e.target.checked)}
                      />
                    }
                    label={
                      <ParamLabel label={t('serverConfig.slots')} tip={t('serverConfig.slotsTip')} />
                    }
                  />
                </Grid>

                {/* Keep & N-Predict */}
                <Grid size={{ xs: 6 }}>
                  <TextField
                    fullWidth
                    size="small"
                    type="number"
                    label={t('serverConfig.keep')}
                    value={config.keep}
                    onChange={(e) => handleChange('keep', Number(e.target.value))}
                    helperText={t('serverConfig.keepHelper')}
                  />
                </Grid>
                <Grid size={{ xs: 6 }}>
                  <TextField
                    fullWidth
                    size="small"
                    type="number"
                    label={t('serverConfig.nPredict')}
                    value={config.nPredict}
                    onChange={(e) => handleChange('nPredict', Number(e.target.value))}
                    helperText={t('serverConfig.nPredictHelper')}
                  />
                </Grid>

                {/* 批处理线程 */}
                <Grid size={{ xs: 6 }}>
                  <TextField
                    fullWidth
                    size="small"
                    type="number"
                    label={t('serverConfig.batchThreads')}
                    value={config.batchThreads}
                    onChange={(e) => handleChange('batchThreads', Number(e.target.value))}
                    slotProps={{ input: { inputProps: { min: 0 } } }}
                    helperText={t('serverConfig.batchThreadsHelper')}
                  />
                </Grid>

                {/* 自定义额外参数 */}
                <Grid size={{ xs: 12 }}>
                  <TextField
                    fullWidth
                    size="small"
                    label={t('serverConfig.extraArgs')}
                    value={config.extraArgs}
                    onChange={(e) => handleChange('extraArgs', e.target.value)}
                    placeholder={t('serverConfig.extraArgsPlaceholder')}
                    helperText={t('serverConfig.extraArgsHelper')}
                    multiline
                    rows={2}
                  />
                </Grid>
              </Grid>
            </AccordionDetails>
          </Accordion>
        </>
      )}

      {/* 底部提示 */}
      <Box sx={{ mt: 1, px: 1 }}>
        <Typography variant="caption" color="text.secondary">
          {t('serverConfig.configHint')}
        </Typography>
      </Box>

      {/* 保存模型配置命名对话框 */}
      <Dialog open={saveDialogOpen} onClose={() => setSaveDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{t('serverConfig.saveConfig')}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            size="small"
            label={t('serverConfig.configName')}
            value={configName}
            onChange={(e) => setConfigName(e.target.value)}
            placeholder={t('serverConfig.configNamePlaceholder')}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSaveDialogOpen(false)}>{t('common.cancel')}</Button>
          <Button variant="contained" onClick={handleSaveConfigWithName} disabled={!configName.trim()}>
            {t('common.confirm')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* AI 优化 Coming Soon 提示 */}
      <Snackbar
        open={aiOptSnack}
        autoHideDuration={3000}
        onClose={() => setAiOptSnack(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="info" variant="filled" onClose={() => setAiOptSnack(false)}>
          {t('serverConfig.aiOptComingSoon')}
        </Alert>
      </Snackbar>

      {/* 配置保存成功提示 */}
      <Snackbar
        open={saveSnack}
        autoHideDuration={2000}
        onClose={() => setSaveSnack(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="success" variant="filled" onClose={() => setSaveSnack(false)}>
          {t('serverConfig.configSaved')}
        </Alert>
      </Snackbar>
    </Box>
  );
}
