import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  Slider,
  TextField,
  Switch,
  FormControlLabel,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Button,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Divider,
  Stack,
  Alert,
  Snackbar,
} from '@mui/material';
import {
  ExpandMore as ExpandMoreIcon,
  Save as SaveIcon,
  Refresh as ResetIcon,
  PlayArrow as LoadIcon,
} from '@mui/icons-material';
import { invoke } from '@tauri-apps/api/core';
import type { ModelInfo, ModelProfile } from '../../types/model';
import type { ServerConfig } from '../../types/server';
import type { BackendBranch } from '../../services/environment';
import { useModelStore } from '../../store/useModelStore';
import { useServerStore } from '../../store/useServerStore';
import { useAppStore } from '../../store/useAppStore';
import { useI18n } from '../../i18n';

interface ModelConfigPanelProps {
  model: ModelInfo;
}

const CACHE_TYPE_OPTIONS = [
  { value: 'f16', labelKey: 'modelConfig.cacheDefault' },
  { value: 'q8_0', label: 'q8_0' },
  { value: 'q4_0', label: 'q4_0' },
  { value: 'q4_1', label: 'q4_1' },
  { value: 'iq4_nl', label: 'iq4_nl' },
  { value: 'q5_0', label: 'q5_0' },
  { value: 'q5_1', label: 'q5_1' },
];

function defaultProfile(modelPath: string): ModelProfile {
  return {
    name: '',
    modelPath,
    backendPath: '',
    host: '127.0.0.1',
    port: 8080,
    gpuLayers: -1,
    contextSize: 4096,
    threads: 8,
    threadsBatch: 0,
    batchSize: 512,
    ubatchSize: 512,
    parallel: 1,
    flashAttention: true,
    mmap: true,
    mlock: false,
    continuousBatching: false,
    cacheTypeK: 'f16',
    cacheTypeV: 'f16',
    splitMode: 'layer',
    tensorSplit: '',
    mainGpu: 0,
    temperature: 0.7,
    topK: 40,
    topP: 0.95,
    minP: 0.05,
    repeatPenalty: 1.1,
    seed: -1,
    mtpEnabled: false,
    mtpDraftNMax: 2,
    noWarmup: false,
    noMmap: false,
    embeddings: false,
    metrics: false,
    slots: false,
    keep: 0,
    nPredict: -1,
    chatTemplate: null,
    enableThinking: false,
    jinja: false,
    multimodalEnabled: false,
    mmprojPath: null,
    customArgs: [],
    extraArgs: '',
  };
}

/** 将 ModelProfile 转换为 ServerConfig 格式 */
function profileToServerConfig(profile: ModelProfile): ServerConfig {
  const store = useServerStore.getState();
  const serverConfig = store.config;
  return {
    ...serverConfig,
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
}

export default function ModelConfigPanel({ model }: ModelConfigPanelProps) {
  const profiles = useModelStore((s) => s.profiles);
  const saveProfile = useModelStore((s) => s.saveProfile);
  const setCurrentPage = useAppStore((s) => s.setCurrentPage);
  const t = useI18n((s) => s.t);

  const [profile, setProfile] = useState<ModelProfile>(() => {
    const found = profiles.find((p) => p.modelPath === model.path);
    return found ?? defaultProfile(model.path);
  });
  const [customArgsText, setCustomArgsText] = useState(profile.customArgs.join(', '));
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [snackMsg, setSnackMsg] = useState<string | null>(null);
  const [snackSeverity, setSnackSeverity] = useState<'success' | 'error'>('success');
  const [currentBackendSupportsMtp, setCurrentBackendSupportsMtp] = useState(true);

  // 当 model 切换时重置
  useEffect(() => {
    const found = profiles.find((p) => p.modelPath === model.path);
    const p = found ?? defaultProfile(model.path);
    setProfile(p);
    setCustomArgsText(p.customArgs.join(', '));
  }, [model.path, profiles]);

  // 检查当前后端是否支持 MTP
  const checkMtpSupport = useCallback(async () => {
    try {
      const settings: { backends_dir: string } = await invoke('get_settings');
      const backendsDirPath = settings.backends_dir;
      if (!backendsDirPath) {
        setCurrentBackendSupportsMtp(true); // 没有配置后端目录，不显示警告
        return;
      }
      const branches = await invoke<BackendBranch[]>('get_backend_branches', {
        backends_dir: backendsDirPath,
      });
      // Check if the current server config's backendPath matches a branch that supports MTP
      const serverConfig = useServerStore.getState().config;
      const currentBackendPath = serverConfig.backendPath;
      if (!currentBackendPath) {
        setCurrentBackendSupportsMtp(true);
        return;
      }
      const matchedBranch = branches.find(
        (b) => b.installPath && currentBackendPath.toLowerCase().includes(b.installPath.toLowerCase())
      );
      if (matchedBranch) {
        setCurrentBackendSupportsMtp(matchedBranch.supportsMtp);
      } else {
        // 无法匹配到分支，默认为支持（Official）
        setCurrentBackendSupportsMtp(true);
      }
    } catch {
      // 查询失败，默认不显示警告
      setCurrentBackendSupportsMtp(true);
    }
  }, []);

  useEffect(() => {
    checkMtpSupport();
  }, [checkMtpSupport]);

  const handleSave = async () => {
    setSaving(true);
    const args = customArgsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const toSave = { ...profile, customArgs: args };
    try {
      await saveProfile(toSave);
      setSnackMsg(t('modelConfig.configSaved'));
      setSnackSeverity('success');
    } catch (e) {
      console.error('保存配置失败', e);
      setSnackMsg(t('modelConfig.saveFailed'));
      setSnackSeverity('error');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadModel = async () => {
    setLoading(true);
    // 1. 先保存配置
    const args = customArgsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const toSave = { ...profile, customArgs: args };
    try {
      await saveProfile(toSave);
    } catch (e) {
      console.error('保存配置失败', e);
      setSnackMsg(t('modelConfig.saveFailed') + ', ' + t('modelConfig.loadFailed'));
      setSnackSeverity('error');
      setLoading(false);
      return;
    }

    // 2. 转换为 ServerConfig 并启动服务
    try {
      const serverConfig = profileToServerConfig(toSave);
      await startServerWithConfig(serverConfig);
      setSnackMsg('模型加载成功');
      setSnackSeverity('success');
      // 3. 跳转到聊天页面
      setCurrentPage('chat');
    } catch (e) {
      console.error('加载模型失败', e);
      setSnackMsg(t('modelConfig.loadFailed') + `: ${e}`);
      setSnackSeverity('error');
    } finally {
      setLoading(false);
    }
  };

  const startServerWithConfig = async (config: ServerConfig) => {
    const { toServerConfigRaw } = await import('../../types/server');
    const raw = toServerConfigRaw(config);
    const result = await invoke('start_server', { config: raw });
    const { setStatus } = useServerStore.getState();
    const { toServerStatus } = await import('../../types/server');
    setStatus(toServerStatus(result as import('../../types/server').ServerStatusRaw));
  };

  const handleReset = () => {
    const p = defaultProfile(model.path);
    setProfile(p);
    setCustomArgsText('');
  };

  const upd = <K extends keyof ModelProfile>(key: K, value: ModelProfile[K]) =>
    setProfile((prev) => ({ ...prev, [key]: value }));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600, px: 2, pt: 1.5, pb: 0.5 }}>
        {t('modelConfig.title')}
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ px: 2, pb: 1 }} noWrap>
        {model.filename}
      </Typography>
      <Divider />

      <Box sx={{ flex: 1, overflow: 'auto' }}>
        {/* ── 1. 计算参数 ── */}
        <Accordion defaultExpanded disableGutters>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('modelConfig.computeParams')}</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Stack spacing={2}>
              {/* GPU 层数 */}
              <Box>
                <Typography variant="caption" gutterBottom>
                  {t('modelConfig.gpuLayers')}：{profile.gpuLayers === -1 ? t('modelConfig.gpuLayersAll') : profile.gpuLayers}
                </Typography>
                <Slider
                  min={-1}
                  max={999}
                  step={1}
                  value={profile.gpuLayers}
                  onChange={(_, v) => upd('gpuLayers', v as number)}
                  marks={[{ value: -1, label: t('modelConfig.gpuLayersAll') }, { value: 0, label: '0' }]}
                  valueLabelDisplay="auto"
                  valueLabelFormat={(v) => v === -1 ? t('modelConfig.gpuLayersAll') : String(v)}
                />
                <TextField
                  label={t('modelConfig.gpuLayers')}
                  type="number"
                  size="small"
                  value={profile.gpuLayers}
                  onChange={(e) => upd('gpuLayers', Number(e.target.value))}
                  slotProps={{ htmlInput: { min: -1, max: 999, step: 1 } }}
                  helperText={t('modelConfig.gpuLayersHelper')}
                  sx={{ mt: 1 }}
                />
              </Box>

              {/* 上下文长度 */}
              <TextField
                label={t('modelConfig.contextSize')}
                type="number"
                size="small"
                value={profile.contextSize}
                onChange={(e) => upd('contextSize', Math.min(Number(e.target.value), 262144))}
                slotProps={{ htmlInput: { min: 512, max: 262144, step: 512 } }}
                helperText={t('modelConfig.contextSizeMax')}
              />

              {/* 批处理大小 */}
              <TextField
                label={t('modelConfig.batchSize')}
                type="number"
                size="small"
                value={profile.batchSize}
                onChange={(e) => upd('batchSize', Math.max(1, Number(e.target.value)))}
                slotProps={{ htmlInput: { min: 1, step: 64 } }}
                helperText={t('modelConfig.batchSizeDefault')}
              />

              {/* 微批处理大小 */}
              <TextField
                label={t('modelConfig.ubatchSize')}
                type="number"
                size="small"
                value={profile.ubatchSize}
                onChange={(e) => upd('ubatchSize', Math.max(1, Number(e.target.value)))}
                slotProps={{ htmlInput: { min: 1, step: 64 } }}
                helperText={t('modelConfig.ubatchSizeDefault')}
              />
            </Stack>
          </AccordionDetails>
        </Accordion>

        {/* ── 2. 线程配置 ── */}
        <Accordion disableGutters>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('modelConfig.threadConfig')}</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Stack spacing={2}>
              <TextField
                label={t('modelConfig.cpuThreads')}
                type="number"
                size="small"
                value={profile.threads}
                onChange={(e) => upd('threads', Math.max(1, Number(e.target.value)))}
                slotProps={{ htmlInput: { min: 1, step: 1 } }}
                helperText={t('modelConfig.cpuThreadsDefault')}
              />
              <TextField
                label={t('modelConfig.batchThreads')}
                type="number"
                size="small"
                value={profile.threadsBatch}
                onChange={(e) => upd('threadsBatch', Math.max(0, Number(e.target.value)))}
                slotProps={{ htmlInput: { min: 0, step: 1 } }}
                helperText={t('modelConfig.batchThreadsHelper')}
              />
            </Stack>
          </AccordionDetails>
        </Accordion>

        {/* ── 3. 并发与注意力 ── */}
        <Accordion disableGutters>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('modelConfig.concurrency')}</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Stack spacing={1}>
              <TextField
                label={t('modelConfig.maxConcurrency')}
                type="number"
                size="small"
                value={profile.parallel}
                onChange={(e) => upd('parallel', Math.max(1, Number(e.target.value)))}
                slotProps={{ htmlInput: { min: 1, step: 1 } }}
                helperText={t('modelConfig.maxConcurrencyHelper')}
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={profile.flashAttention}
                    onChange={(e) => upd('flashAttention', e.target.checked)}
                    size="small"
                  />
                }
                label={<Typography variant="caption">Flash Attention</Typography>}
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={profile.mmap}
                    onChange={(e) => upd('mmap', e.target.checked)}
                    size="small"
                  />
                }
                label={<Typography variant="caption">Memory Map (mmap)</Typography>}
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={profile.mlock}
                    onChange={(e) => upd('mlock', e.target.checked)}
                    size="small"
                  />
                }
                label={<Typography variant="caption">Memory Lock (mlock)</Typography>}
              />
            </Stack>
          </AccordionDetails>
        </Accordion>

        {/* ── 4. 缓存与优化 ── */}
        <Accordion disableGutters>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('modelConfig.cacheOptimization')}</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Stack spacing={2}>
              <FormControlLabel
                control={
                  <Switch
                    checked={profile.continuousBatching}
                    onChange={(e) => upd('continuousBatching', e.target.checked)}
                    size="small"
                  />
                }
                label={<Typography variant="caption">{t('modelConfig.contBatching')}</Typography>}
              />
              <FormControl size="small" fullWidth>
                <InputLabel>{t('modelConfig.kCacheType')}</InputLabel>
                <Select
                  value={profile.cacheTypeK}
                  label={t('modelConfig.kCacheType')}
                  onChange={(e) => upd('cacheTypeK', e.target.value)}
                >
                  {CACHE_TYPE_OPTIONS.map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>
                      {opt.labelKey ? t(opt.labelKey) : opt.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" fullWidth>
                <InputLabel>{t('modelConfig.vCacheType')}</InputLabel>
                <Select
                  value={profile.cacheTypeV}
                  label={t('modelConfig.vCacheType')}
                  onChange={(e) => upd('cacheTypeV', e.target.value)}
                >
                  {CACHE_TYPE_OPTIONS.map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>
                      {opt.labelKey ? t(opt.labelKey) : opt.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>
          </AccordionDetails>
        </Accordion>

        {/* ── 5. 多 GPU 分割 ── */}
        <Accordion disableGutters>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('modelConfig.multiGpu')}</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Stack spacing={2}>
              <FormControl size="small" fullWidth>
                <InputLabel>{t('modelConfig.splitMode')}</InputLabel>
                <Select
                  value={profile.splitMode}
                  label={t('modelConfig.splitMode')}
                  onChange={(e) => upd('splitMode', e.target.value)}
                >
                  <MenuItem value="layer">{t('modelConfig.splitLayer')}</MenuItem>
                  <MenuItem value="row">{t('modelConfig.splitRow')}</MenuItem>
                  <MenuItem value="none">{t('modelConfig.splitNone')}</MenuItem>
                </Select>
              </FormControl>

              <TextField
                label={t('modelConfig.tensorSplit')}
                size="small"
                value={profile.tensorSplit}
                onChange={(e) => upd('tensorSplit', e.target.value)}
                placeholder={t('modelConfig.tensorSplitPlaceholder')}
                helperText={t('modelConfig.tensorSplitHelper')}
              />
            </Stack>
          </AccordionDetails>
        </Accordion>

        {/* ── 6. 采样参数 ── */}
        <Accordion disableGutters>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('modelConfig.sampling')}</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Stack spacing={2}>
              <TextField
                label="Temperature"
                type="number"
                size="small"
                value={profile.temperature}
                onChange={(e) => upd('temperature', Number(e.target.value))}
                slotProps={{ htmlInput: { min: 0, max: 2, step: 0.05 } }}
                helperText="默认 0.7"
              />
              <TextField
                label="Top-K"
                type="number"
                size="small"
                value={profile.topK}
                onChange={(e) => upd('topK', Math.max(0, Number(e.target.value)))}
                slotProps={{ htmlInput: { min: 0, step: 1 } }}
                helperText="默认 40"
              />
              <TextField
                label="Top-P"
                type="number"
                size="small"
                value={profile.topP}
                onChange={(e) => upd('topP', Number(e.target.value))}
                slotProps={{ htmlInput: { min: 0, max: 1, step: 0.01 } }}
                helperText="默认 0.95"
              />
              <TextField
                label="Min-P"
                type="number"
                size="small"
                value={profile.minP}
                onChange={(e) => upd('minP', Number(e.target.value))}
                slotProps={{ htmlInput: { min: 0, max: 1, step: 0.01 } }}
                helperText="默认 0.05"
              />
              <TextField
                label={t('modelConfig.repeatPenalty')}
                type="number"
                size="small"
                value={profile.repeatPenalty}
                onChange={(e) => upd('repeatPenalty', Number(e.target.value))}
                slotProps={{ htmlInput: { min: 0.5, max: 2, step: 0.05 } }}
                helperText={t('modelConfig.repeatPenaltyDefault')}
              />
              <TextField
                label="Seed"
                type="number"
                size="small"
                value={profile.seed}
                onChange={(e) => upd('seed', Number(e.target.value))}
                slotProps={{ htmlInput: { step: 1 } }}
                helperText="-1 = 随机"
              />
            </Stack>
          </AccordionDetails>
        </Accordion>

        {/* ── 7. MTP 推测解码 ── */}
        <Accordion disableGutters>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('modelConfig.mtpTitle')}</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Stack spacing={2}>
              <FormControlLabel
                control={
                  <Switch
                    checked={profile.mtpEnabled}
                    onChange={(e) => upd('mtpEnabled', e.target.checked)}
                    size="small"
                  />
                }
                label={<Typography variant="caption">{t('modelConfig.mtpEnable')}</Typography>}
              />
              <TextField
                label={t('modelConfig.mtpDraftNMax')}
                type="number"
                size="small"
                value={profile.mtpDraftNMax}
                onChange={(e) => upd('mtpDraftNMax', Math.max(1, Number(e.target.value)))}
                slotProps={{ htmlInput: { min: 1, max: 5, step: 1 } }}
                helperText={t('modelConfig.mtpDraftNMaxHelper')}
                disabled={!profile.mtpEnabled}
              />
              {profile.mtpEnabled && !currentBackendSupportsMtp && (
                <Alert severity="warning" variant="outlined" sx={{ py: 0 }}>
                  {t('modelConfig.mtpNotSupported')}
                </Alert>
              )}
            </Stack>
          </AccordionDetails>
        </Accordion>

        {/* ── 自定义参数 ── */}
        <Accordion disableGutters>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('modelConfig.customArgs')}</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <TextField
              label={t('modelConfig.customArgs')}
              multiline
              rows={3}
              fullWidth
              size="small"
              value={customArgsText}
              onChange={(e) => setCustomArgsText(e.target.value)}
              placeholder="--arg1 value1, --arg2 value2"
              helperText={t('modelConfig.customArgsHelper')}
            />
          </AccordionDetails>
        </Accordion>
      </Box>

      {/* 操作按钮 */}
      <Divider />
      <Box sx={{ display: 'flex', gap: 1, p: 1.5 }}>
        <Button
          variant="contained"
          size="small"
          startIcon={<SaveIcon />}
          onClick={handleSave}
          disabled={saving}
          sx={{ flex: 1 }}
        >
          {saving ? t('modelConfig.saving') : t('modelConfig.save')}
        </Button>
        <Button
          variant="contained"
          color="success"
          size="small"
          startIcon={<LoadIcon />}
          onClick={handleLoadModel}
          disabled={loading}
          sx={{ flex: 1 }}
        >
          {loading ? t('modelConfig.loading') : t('modelConfig.loadModel')}
        </Button>
        <Button
          variant="outlined"
          size="small"
          startIcon={<ResetIcon />}
          onClick={handleReset}
        >
          {t('modelConfig.reset')}
        </Button>
      </Box>

      {/* 提示消息 */}
      <Snackbar
        open={snackMsg !== null}
        autoHideDuration={3000}
        onClose={() => setSnackMsg(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSnackMsg(null)}
          severity={snackSeverity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {snackMsg}
        </Alert>
      </Snackbar>
    </Box>
  );
}
