import { useState, useEffect, useCallback, useRef, type KeyboardEvent } from 'react';
import {
  Box,
  Typography,
  TextField,
  IconButton,
  Button,
  CircularProgress,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Chip,
  Collapse,
  Tooltip,
  Paper,
  Divider,
  Badge,
  Tabs,
  Tab,
  useTheme,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import DownloadIcon from '@mui/icons-material/Download';
import ThumbUpIcon from '@mui/icons-material/ThumbUp';
import MemoryIcon from '@mui/icons-material/Memory';
import LightbulbIcon from '@mui/icons-material/Lightbulb';
import CloudDownloadIcon from '@mui/icons-material/CloudDownload';
import TranslateIcon from '@mui/icons-material/Translate';
import { invoke } from '@tauri-apps/api/core';
import { useDownloadStore } from '../../store/useDownloadStore';
import { useServerStore } from '../../store/useServerStore';
import { useAppStore } from '../../store/useAppStore';
import { useI18n } from '../../i18n';
import { matrixStyles } from '../../theme';
import { searchHfModels, getHfModelFiles, searchModelScopeModels, getModelScopeModelFiles } from '../../services/download';
import { getSettings } from '../../services/settings';
import type { HfModelResult, HfFileInfo } from '../../types/download';
import DownloadQueue from '../Download/DownloadQueue';

// ─── Filter Options ──────────────────────────────────────────────────────────

const PARAM_OPTIONS = [
  { label: '全部参数量', value: '' },
  { label: '1-3B (超轻量)', value: '1b,2b,3b' },
  { label: '7-8B (轻量)', value: '7b,8b' },
  { label: '13-14B (中等)', value: '13b,14b' },
  { label: '27-34B (较大)', value: '27b,30b,34b' },
  { label: '70B+ (大型)', value: '70b,72b' },
];

const ARCH_OPTIONS = [
  { label: '全部架构', value: '' },
  { label: 'Qwen (阿里)', value: 'qwen' },
  { label: 'Gemma (Google)', value: 'gemma' },
  { label: 'DeepSeek', value: 'deepseek' },
  { label: 'Llama (Meta)', value: 'llama' },
  { label: 'Mistral', value: 'mistral' },
  { label: 'Phi (Microsoft)', value: 'phi' },
  { label: 'GLM (智谱)', value: 'glm' },
  { label: 'Falcon', value: 'falcon' },
  { label: 'Mixtral (MoE)', value: 'mixtral' },
];

const AUTHOR_OPTIONS = [
  { label: '全部作者', value: '' },
  { label: 'bartowski', value: 'bartowski' },
  { label: 'unsloth', value: 'unsloth' },
  { label: 'lmstudio-community', value: 'lmstudio-community' },
  { label: 'TheBloke', value: 'TheBloke' },
  { label: 'QuantFactory', value: 'QuantFactory' },
  { label: 'Qwen (官方)', value: 'Qwen' },
  { label: 'Google (官方)', value: 'google' },
  { label: 'Meta (官方)', value: 'meta-llama' },
  { label: 'MistralAI (官方)', value: 'mistralai' },
  { label: 'Microsoft (官方)', value: 'microsoft' },
];

const CAPABILITY_TAGS = [
  { label: 'Vision', keywords: ['vision', 'multimodal', 'image', 'vl'] },
  { label: 'Tools', keywords: ['tool', 'function-calling', 'tool-use'] },
  { label: 'Thinking', keywords: ['reasoning', 'thinking', 'think'] },
  { label: 'Code', keywords: ['code', 'coder', 'coding'] },
  { label: 'Math', keywords: ['math'] },
];

// ─── Capability chip styles ──────────────────────────────────────────────────

const capabilityChipSx: Record<string, object> = {
  Vision: { bgcolor: 'rgba(156,39,176,0.18)', color: '#ce93d8', borderColor: '#9c27b0' },
  Tools: { bgcolor: 'rgba(33,150,243,0.18)', color: '#90caf9', borderColor: '#1976d2' },
  Thinking: { bgcolor: 'rgba(255,152,0,0.18)', color: '#ffcc80', borderColor: '#f57c00' },
  Code: { bgcolor: 'rgba(76,175,80,0.18)', color: '#a5d6a7', borderColor: '#388e3c' },
  Math: { bgcolor: 'rgba(233,30,99,0.18)', color: '#f48fb1', borderColor: '#c2185b' },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDownloads(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toString();
}

function getVramRecommendation(vramMb: number): string {
  if (vramMb >= 48_000) return '推荐 70B Q4 或 34B Q6 量化模型';
  if (vramMb >= 24_000) return '推荐 13B-27B Q4/Q6 量化模型';
  if (vramMb >= 16_000) return '推荐 7B-13B Q4/Q6 量化模型';
  if (vramMb >= 8_000) return '推荐 7B Q4/Q5 量化模型';
  if (vramMb > 0) return '推荐 3B 以下轻量模型或 CPU 推理';
  return '未检测到 GPU，推荐 3B 以下轻量模型或 CPU 推理';
}

/** Filter results client-side by parameters/architecture/capabilities */
function applyClientFilters(
  results: HfModelResult[],
  paramFilter: string,
  archFilter: string,
  capTags: string[],
): HfModelResult[] {
  return results.filter((m) => {
    if (!m || !m.id) return false;
    const idLower = (m.id ?? '').toLowerCase();
    const nameLower = (m.modelName ?? '').toLowerCase();

    // param filter
    if (paramFilter) {
      const params = paramFilter.split(',');
      const matchParam = params.some((p) => idLower.includes(p) || nameLower.includes(p));
      if (!matchParam) return false;
    }

    // arch filter
    if (archFilter) {
      const matchArch = idLower.includes(archFilter) || nameLower.includes(archFilter);
      if (!matchArch) return false;
    }

    // capability tags filter
    if (capTags.length > 0) {
      const capDef = CAPABILITY_TAGS.filter((c) => capTags.includes(c.label));
      for (const cap of capDef) {
        const hasCap =
          cap.keywords.some((kw) => idLower.includes(kw)) ||
          (m.tags ?? []).some((t) => cap.keywords.some((kw) => (t ?? '').toLowerCase().includes(kw))) ||
          (m.capabilities ?? []).includes(cap.label);
        if (!hasCap) return false;
      }
    }

    return true;
  });
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function OnlineDownloadTab() {
  const downloadTasks = useDownloadStore((s) => s.downloadTasks);
  const initListeners = useDownloadStore((s) => s.initListeners);

  const activeCount = downloadTasks.filter(
    (t) => t.status === 'downloading' || t.status === 'paused',
  ).length;

  const [subTab, setSubTab] = useState(0);
  const t = useI18n((s) => s.t);

  // 确保下载事件监听器已初始化（idempotent，多次调用安全）
  const listenerInitialized = useRef(false);
  useEffect(() => {
    if (!listenerInitialized.current) {
      listenerInitialized.current = true;
      initListeners();
    }
  }, [initListeners]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Sub tabs */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider', flexShrink: 0, px: 2 }}>
        <Tabs
          value={subTab}
          onChange={(_, v) => setSubTab(v)}
          sx={{ '& .MuiTab-root': { textTransform: 'none', minHeight: 40 } }}
        >
          <Tab
            icon={<CloudDownloadIcon sx={{ fontSize: 16 }} />}
            iconPosition="start"
            label={t('models.tab.search')}
          />
          <Tab
            icon={
              <Badge badgeContent={activeCount} color="primary" invisible={activeCount === 0}>
                <DownloadIcon sx={{ fontSize: 16 }} />
              </Badge>
            }
            iconPosition="start"
            label={t('download.queue')}
          />
        </Tabs>
      </Box>

      <Box sx={{ flex: 1, overflow: 'hidden', display: subTab === 0 ? 'flex' : 'none', flexDirection: 'column' }}>
        <ModelSearchPanel />
      </Box>
      <Box sx={{ flex: 1, overflow: 'hidden', p: 2, pt: 1, display: subTab === 1 ? 'flex' : 'none', flexDirection: 'column' }}>
        <DownloadQueue />
      </Box>
    </Box>
  );
}

// ─── Model Search Panel ───────────────────────────────────────────────────────

function ModelSearchPanel() {
  const [source, setSource] = useState<'hf' | 'modelscope'>('hf');
  const [query, setQuery] = useState('');
  const [paramFilter, setParamFilter] = useState('');
  const [archFilter, setArchFilter] = useState('');
  const [authorFilter, setAuthorFilter] = useState('');
  const [capTags, setCapTags] = useState<string[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [allResults, setAllResults] = useState<HfModelResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [vramMb, setVramMb] = useState(0);
  const [gpuName, setGpuName] = useState('');

  const theme = useTheme();
  const themeMode = useAppStore((s) => s.themeMode);
  const isMatrix = themeMode === 'matrix';
  const gpus = useServerStore((s) => s.gpus);
  const t = useI18n((s) => s.t);

  // Get VRAM from server store gpus or from system info
  useEffect(() => {
    if (gpus && gpus.length > 0) {
      const total = gpus.reduce((acc, g) => acc + (g.vramTotalMb ?? 0), 0);
      setVramMb(total);
      setGpuName(gpus[0].name ?? '');
    } else {
      // Try invoking get_gpu_info
      invoke<{ name: string; vramTotalMb: number }[]>('get_gpu_info')
        .then((list) => {
          if (list.length > 0) {
            const total = list.reduce((acc, g) => acc + (g.vramTotalMb ?? 0), 0);
            setVramMb(total);
            setGpuName(list[0].name ?? '');
          }
        })
        .catch(() => {
          // ignore
        });
    }
  }, [gpus]);

  const handleSearch = useCallback(async () => {
    setIsSearching(true);
    setHasSearched(true);
    try {
      if (source === 'hf') {
        const author = authorFilter || undefined;
        const results = await searchHfModels(query.trim(), 50, author, 'downloads');
        setAllResults(results);
      } else {
        const results = await searchModelScopeModels(query.trim(), 50);
        setAllResults(results);
      }
    } catch (err) {
      console.error('搜索失败', err);
      setAllResults([]);
    } finally {
      setIsSearching(false);
    }
  }, [query, authorFilter, source]);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleSearch();
  };

  const toggleCapTag = (tag: string) => {
    setCapTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const filteredResults = applyClientFilters(allResults, paramFilter, archFilter, capTags);

  const recommendation = getVramRecommendation(vramMb);

  // Guard: filter out any null/undefined entries that may come from API
  const safeResults = filteredResults.filter((m): m is HfModelResult => !!m && !!m.id);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', p: 2, pt: 1.5 }}>
      {/* Source Switcher */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, flexShrink: 0 }}>
        <TranslateIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
        <Box sx={{ display: 'flex', borderRadius: 1, overflow: 'hidden', border: `1px solid ${isMatrix ? matrixStyles.border : theme.palette.divider}` }}>
          {(['hf', 'modelscope'] as const).map((s) => (
            <Box
              key={s}
              onClick={() => { setSource(s); setAllResults([]); setHasSearched(false); }}
              sx={{
                px: 2, py: 0.5, fontSize: '0.78rem', cursor: 'pointer',
                bgcolor: source === s ? (isMatrix ? matrixStyles.greenDim : theme.palette.primary.main) : 'transparent',
                color: source === s ? '#fff' : 'text.secondary',
                fontWeight: source === s ? 600 : 400,
                transition: 'all 0.15s',
                '&:hover': { bgcolor: source === s ? undefined : isMatrix ? 'rgba(0,230,118,0.06)' : 'action.hover' },
              }}
            >
              {s === 'hf' ? 'HuggingFace' : 'ModelScope'}
            </Box>
          ))}
        </Box>
        {/* Author filter only makes sense for HuggingFace */}
        {source === 'hf' && (
          <Typography variant="caption" sx={{ color: 'text.secondary', ml: 1 }}>
            * 仅提供作者过滤
          </Typography>
        )}
      </Box>

      {/* Search Bar */}
      <Box sx={{ display: 'flex', gap: 1, mb: 1.5, flexShrink: 0 }}>
        <TextField
          fullWidth
          size="small"
          placeholder={source === 'hf' ? '输入关键词搜索 HuggingFace GGUF 模型...' : '输入关键词搜索 ModelScope GGUF 模型...'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <IconButton
          onClick={handleSearch}
          disabled={isSearching}
          sx={{
            bgcolor: isMatrix ? 'rgba(0,230,118,0.12)' : theme.palette.primary.main,
            color: isMatrix ? matrixStyles.green : '#fff',
            borderRadius: 2,
            px: 2,
            border: isMatrix ? `1px solid ${matrixStyles.greenDim}` : 'none',
            boxShadow: isMatrix ? `0 0 10px ${matrixStyles.greenGlow}` : 'none',
            '&:hover': {
              bgcolor: isMatrix ? 'rgba(0,230,118,0.2)' : theme.palette.primary.dark,
              boxShadow: isMatrix ? `0 0 16px ${matrixStyles.greenGlowStrong}` : 'none',
            },
            '&:disabled': { opacity: 0.4, bgcolor: isMatrix ? 'rgba(0,230,118,0.04)' : theme.palette.action.disabledBackground },
          }}
        >
          {isSearching ? (
            <CircularProgress size={20} sx={{ color: isMatrix ? matrixStyles.green : '#fff' }} />
          ) : (
            <SearchIcon />
          )}
        </IconButton>
      </Box>

      {/* Filter Row */}
      <Paper
        elevation={0}
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 1,
          p: 1.5,
          mb: 1.5,
          flexShrink: 0,
          bgcolor: isMatrix ? matrixStyles.surface : undefined,
          border: isMatrix ? `1px solid ${matrixStyles.border}` : undefined,
          boxShadow: isMatrix ? `0 0 10px ${matrixStyles.greenGlow}` : undefined,
        }}
      >
        {/* Parameters */}
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel sx={{ fontSize: '0.8rem' }}>{t('models.filter.parameters')}</InputLabel>
          <Select
            label={t('models.filter.parameters')}
            value={paramFilter}
            onChange={(e) => setParamFilter(e.target.value)}
            sx={{ fontSize: '0.8rem' }}
          >
            {PARAM_OPTIONS.map((o) => (
              <MenuItem key={o.value} value={o.value} sx={{ fontSize: '0.8rem' }}>
                {o.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {/* Architecture */}
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel sx={{ fontSize: '0.8rem' }}>{t('models.filter.architecture')}</InputLabel>
          <Select
            label={t('models.filter.architecture')}
            value={archFilter}
            onChange={(e) => setArchFilter(e.target.value)}
            sx={{ fontSize: '0.8rem' }}
          >
            {ARCH_OPTIONS.map((o) => (
              <MenuItem key={o.value} value={o.value} sx={{ fontSize: '0.8rem' }}>
                {o.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {/* Author */}
        <FormControl size="small" sx={{ minWidth: 170 }}>
          <InputLabel sx={{ fontSize: '0.8rem' }}>{t('models.filter.author')}</InputLabel>
          <Select
            label={t('models.filter.author')}
            value={authorFilter}
            onChange={(e) => setAuthorFilter(e.target.value)}
            sx={{ fontSize: '0.8rem' }}
          >
            {AUTHOR_OPTIONS.map((o) => (
              <MenuItem key={o.value} value={o.value} sx={{ fontSize: '0.8rem' }}>
                {o.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />

        {/* Capability tags */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
          <Typography
            variant="caption"
            sx={{
              mr: 0.5,
              whiteSpace: 'nowrap',
              color: isMatrix ? matrixStyles.greenDim : 'text.secondary',
              fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
            }}
          >
            {isMatrix ? 'cap:' : '能力:'}
          </Typography>
          {CAPABILITY_TAGS.map((cap) => {
            const active = capTags.includes(cap.label);
            return (
              <Chip
                key={cap.label}
                label={cap.label}
                size="small"
                variant={active ? 'filled' : 'outlined'}
                onClick={() => toggleCapTag(cap.label)}
                sx={{
                  height: 24,
                  fontSize: '0.72rem',
                  cursor: 'pointer',
                  ...(active
                    ? (capabilityChipSx[cap.label] ?? {
                        bgcolor: theme.palette.primary.main + '20',
                        color: theme.palette.primary.main,
                        borderColor: theme.palette.primary.main,
                      })
                    : {
                        borderColor: theme.palette.divider,
                        color: theme.palette.text.secondary,
                      }),
                  transition: 'all 0.15s',
                }}
              />
            );
          })}
        </Box>
      </Paper>

      {/* Hardware Recommendation Card */}
      <Paper
        elevation={0}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          p: 1.5,
          mb: 1.5,
          flexShrink: 0,
          bgcolor: isMatrix
            ? 'rgba(0,230,118,0.05)'
            : theme.palette.mode === 'dark'
            ? 'rgba(13,147,115,0.08)'
            : 'rgba(13,147,115,0.06)',
          border: `1px solid ${
            isMatrix
              ? matrixStyles.border
              : theme.palette.mode === 'dark'
              ? 'rgba(13,147,115,0.25)'
              : 'rgba(13,147,115,0.2)'
          }`,
          boxShadow: isMatrix ? `0 0 10px ${matrixStyles.greenGlow}` : 'none',
        }}
      >
        <LightbulbIcon sx={{ color: isMatrix ? matrixStyles.green : theme.palette.primary.main, fontSize: 20, flexShrink: 0 }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            {gpuName && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <MemoryIcon sx={{ fontSize: 14, color: isMatrix ? matrixStyles.green : theme.palette.primary.main }} />
                <Typography
                  variant="caption"
                  sx={{
                    color: isMatrix ? matrixStyles.green : theme.palette.primary.main,
                    fontWeight: 600,
                    fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                  }}
                >
                  {gpuName}
                  {vramMb > 0 && ` (${(vramMb / 1024).toFixed(0)}GB)`}
                </Typography>
              </Box>
            )}
            <Typography
              variant="caption"
              sx={{
                color: isMatrix ? matrixStyles.greenDim : 'text.secondary',
                fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
              }}
            >
              {recommendation}
            </Typography>
          </Box>
        </Box>
      </Paper>

      {/* Results Count */}
      {hasSearched && !isSearching && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1, flexShrink: 0 }}>
          <Typography
            variant="caption"
            sx={{
              color: isMatrix ? matrixStyles.greenDim : 'text.secondary',
              fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
            }}
          >
            {filteredResults.length > 0
              ? isMatrix
                ? `results: ${filteredResults.length}${allResults.length !== filteredResults.length ? ` / ${allResults.length}` : ''}`
                : `找到 ${filteredResults.length} 个模型${allResults.length !== filteredResults.length ? `（共 ${allResults.length} 个，已过滤）` : ''}`
              : isMatrix
              ? 'ERR: NO_MATCH'
              : '无匹配结果'}
          </Typography>
        </Box>
      )}

      {/* Results List */}
      <Box sx={{ flex: 1, overflow: 'auto' }}>
        {isSearching && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        )}

        {!isSearching && !hasSearched && (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 8 }}>
            <SearchIcon sx={{ fontSize: 52, color: isMatrix ? matrixStyles.greenDim : theme.palette.text.disabled, mb: 1.5 }} />
            <Typography
              sx={{
                color: isMatrix ? matrixStyles.greenDim : theme.palette.text.disabled,
                fontSize: '0.875rem',
                fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
              }}
            >
              {isMatrix ? '> 等待输入查询指令...' : '输入关键词或选择筛选条件后点击搜索'}
            </Typography>
          </Box>
        )}

        {!isSearching && hasSearched && filteredResults.length === 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 8 }}>
            <Typography
              variant="h6"
              sx={{
                color: isMatrix ? matrixStyles.greenDim : theme.palette.text.disabled,
                fontSize: '0.95rem',
                fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                mb: 0.5,
              }}
            >
              {isMatrix ? '// 未找到匹配项 //' : '未找到匹配的模型'}
            </Typography>
            <Typography
              sx={{
                color: isMatrix ? matrixStyles.greenDim : theme.palette.text.disabled,
                fontSize: '0.8rem',
                fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                mb: 2,
                opacity: 0.7,
              }}
            >
              {isMatrix ? '> 试试搜索以下热门模型...' : '试试搜索以下热门模型：'}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 400 }}>
              {['Qwen2.5', 'Llama 3', 'DeepSeek', 'Mistral', 'Phi-4'].map((tag) => (
                <Button
                  key={tag}
                  variant="outlined"
                  size="small"
                  onClick={() => setQuery(tag)}
                  sx={{
                    color: isMatrix ? matrixStyles.green : theme.palette.primary.main,
                    borderColor: isMatrix ? matrixStyles.greenDim : theme.palette.primary.light,
                    fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                    textTransform: 'none',
                    borderRadius: 2,
                    fontSize: 12,
                  }}
                >
                  {tag}
                </Button>
              ))}
            </Box>
          </Box>
        )}

        {!isSearching && filteredResults.length > 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, pb: 1 }}>
            {safeResults.map((model) => (
              <ModelResultCard key={model.id} model={model} source={source} />
            ))}
          </Box>
        )}
      </Box>
    </Box>
  );
}

// ─── Model Result Card ────────────────────────────────────────────────────────

function ModelResultCard({ model, source }: { model: HfModelResult; source: 'hf' | 'modelscope' }) {
  const [expanded, setExpanded] = useState(false);
  const [files, setFiles] = useState<HfFileInfo[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [modelsDir, setModelsDir] = useState('');
  const [fileListError, setFileListError] = useState('');
  const [downloadError, setDownloadError] = useState('');

  const theme = useTheme();
  const themeMode = useAppStore((s) => s.themeMode);
  const isMatrix = themeMode === 'matrix';
  const t = useI18n((s) => s.t);
  const downloadTasks = useDownloadStore((s) => s.downloadTasks);
  const startDownload = useDownloadStore((s) => s.startDownload);

  const gpus = useServerStore((s) => s.gpus);
  const totalVramMb = gpus?.reduce((sum, g) => sum + (g.vramTotalMb ?? 0), 0) ?? 0;

  // Fetch models directory from settings
  useEffect(() => {
    getSettings()
      .then((s) => setModelsDir(s.modelsDir ?? ''))
      .catch(() => {});
  }, []);

  const handleToggle = async () => {
    if (!expanded && files.length === 0) {
      setLoadingFiles(true);
      setFileListError('');
      try {
        const list = source === 'hf'
          ? await getHfModelFiles(model.id)
          : await getModelScopeModelFiles(model.id);
        setFiles(list);
      } catch (err: any) {
        setFiles([]);
        setFileListError(err?.message || err || '获取文件列表失败');
      } finally {
        setLoadingFiles(false);
      }
    }
    setExpanded((v) => !v);
  };

  const handleDownload = async (file: HfFileInfo) => {
    setDownloadError('');
    if (!modelsDir) {
      setDownloadError('未设置模型下载目录，请在设置中配置');
      return;
    }

    // 用模型 ID 的最后一段作为子目录名（去掉 author/ 前缀）
    const modelFolder = model.id.includes('/')
      ? model.id.split('/').pop()!
      : model.id;
    // 清理非法字符
    const safeFolderName = modelFolder.replace(/[<>:"/\\|?*]/g, '_');
    const targetDir = `${modelsDir}/${safeFolderName}`;

    const downloadUrl = source === 'hf'
      ? `https://huggingface.co/${model.id}/resolve/main/${file.filename}?download=true`
      : `https://modelscope.cn/api/v1/models/${model.id}/repo?Revision=master&FilePath=${encodeURIComponent(file.filename)}`;
    try {
      await startDownload(downloadUrl, targetDir, file.filename);
    } catch (error) {
      setDownloadError('启动下载失败，请检查网络连接和下载目录设置');
      console.error('下载失败:', error);
    }
  };

  const isFileDownloading = (filename: string) =>
    downloadTasks.some(
      (t) => t.filename === filename && (t.status === 'downloading' || t.status === 'paused'),
    );

  const isFileCompleted = (filename: string) =>
    downloadTasks.some((t) => t.filename === filename && t.status === 'completed');

  return (
    <Box
      sx={{
        borderRadius: 2,
        border: `1px solid ${isMatrix ? matrixStyles.border : theme.palette.divider}`,
        bgcolor: isMatrix ? matrixStyles.surface : theme.palette.background.paper,
        overflow: 'hidden',
        transition: 'border-color 0.2s, background-color 0.2s',
        '&:hover': {
          borderColor: isMatrix
            ? matrixStyles.greenDim
            : theme.palette.mode === 'dark'
            ? 'rgba(255,255,255,0.15)'
            : 'rgba(0,0,0,0.15)',
          boxShadow: isMatrix ? `0 0 12px ${matrixStyles.greenGlow}` : 'none',
        },
      }}
    >
      {/* Header Row */}
      <Box
        onClick={handleToggle}
        sx={{
          p: 1.5,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 1,
        }}
      >
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {/* Model ID */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
            <Typography
              variant="subtitle2"
              noWrap
              sx={{
                fontSize: '0.875rem',
                fontWeight: 600,
                fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
              }}
            >
              <Box component="span" sx={{ color: isMatrix ? matrixStyles.green : theme.palette.primary.main }}>
                {model.author}
              </Box>
              <Box component="span" sx={{ color: isMatrix ? matrixStyles.greenDim : theme.palette.text.disabled, mx: 0.5 }}>
                /
              </Box>
              <Box component="span" sx={{ color: isMatrix ? matrixStyles.green : theme.palette.text.primary }}>
                {model.modelName}
              </Box>
            </Typography>
          </Box>

          {/* Stats */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 0.75 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <DownloadIcon sx={{ fontSize: 13, color: isMatrix ? matrixStyles.greenDim : theme.palette.text.secondary }} />
              <Typography
                variant="caption"
                sx={{
                  color: isMatrix ? matrixStyles.greenDim : theme.palette.text.secondary,
                  fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                }}
              >
                {formatDownloads(model.downloads ?? 0)}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <ThumbUpIcon sx={{ fontSize: 13, color: isMatrix ? matrixStyles.greenDim : theme.palette.text.disabled }} />
              <Typography
                variant="caption"
                sx={{
                  color: isMatrix ? matrixStyles.greenDim : theme.palette.text.disabled,
                  fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                }}
              >
                {model.likes ?? 0}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Typography
                variant="caption"
                sx={{
                  color: isMatrix ? matrixStyles.greenDim : theme.palette.text.disabled,
                  fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                  opacity: 0.7,
                }}
              >
                {expanded ? '' : isMatrix ? '[expand for size]' : '展开查看文件大小'}
              </Typography>
            </Box>
          </Box>

          {/* Tags & Capabilities */}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
            {(model.capabilities ?? []).map((cap) => (
              <Chip
                key={cap}
                label={cap}
                size="small"
                variant="outlined"
                sx={{
                  height: 20,
                  fontSize: '0.68rem',
                  ...(capabilityChipSx[cap] ?? {}),
                }}
              />
            ))}
            <Chip
              label="GGUF"
              size="small"
              sx={{
                height: 20,
                fontSize: '0.68rem',
                bgcolor: theme.palette.primary.main + '15',
                color: theme.palette.primary.main,
                borderColor: theme.palette.primary.main + '40',
              }}
              variant="outlined"
            />
          </Box>
        </Box>

        {/* Expand icon */}
        <Box sx={{ flexShrink: 0, mt: 0.25 }}>
          {expanded ? (
            <ExpandLessIcon sx={{ fontSize: 18, color: theme.palette.text.secondary }} />
          ) : (
            <ExpandMoreIcon sx={{ fontSize: 18, color: theme.palette.text.disabled }} />
          )}
        </Box>
      </Box>

      {/* File List (collapsed) */}
      <Collapse in={expanded} timeout="auto">
        <Divider sx={{ borderColor: isMatrix ? matrixStyles.border : theme.palette.divider }} />
        <Box sx={{ px: 2, py: 1 }}>
          {loadingFiles ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1 }}>
              <CircularProgress size={14} />
              <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                加载文件列表...
              </Typography>
            </Box>
          ) : files.length === 0 ? (
            <Box>
              <Typography variant="caption" sx={{ color: theme.palette.text.disabled, display: 'block', py: 0.5 }}>
                没有可下载的 GGUF 文件
              </Typography>
              {fileListError && (
                <Typography variant="caption" sx={{ color: 'error.main', display: 'block', py: 0.5 }}>
                  错误: {fileListError}
                </Typography>
              )}
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              <Typography variant="caption" sx={{ color: theme.palette.text.secondary, mb: 0.5 }}>
                GGUF 模型文件 ({files.length})
              </Typography>
              {files.map((file) => {
                const downloading = isFileDownloading(file.filename);
                const completed = isFileCompleted(file.filename);
                return (
                  <Box
                    key={file.filename}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      py: 0.5,
                      px: 1,
                      borderRadius: 1,
                      '&:hover': { bgcolor: theme.palette.action.hover },
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1, minWidth: 0 }}>
                      <Typography
                        variant="body2"
                        noWrap
                        sx={{
                          flex: 1,
                          minWidth: 0,
                          fontSize: '0.8rem',
                          color: completed
                            ? isMatrix
                              ? matrixStyles.greenDim
                              : theme.palette.text.disabled
                            : isMatrix
                            ? matrixStyles.green
                            : theme.palette.text.primary,
                          fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                        }}
                      >
                        {file.filename}
                      </Typography>
                      {file.quantization && (
                        <Chip
                          label={file.quantization}
                          size="small"
                          sx={{
                            height: 18,
                            fontSize: '0.66rem',
                            flexShrink: 0,
                            bgcolor: 'rgba(255,152,0,0.15)',
                            color: '#f57c00',
                            borderColor: 'rgba(255,152,0,0.4)',
                          }}
                          variant="outlined"
                        />
                      )}
                      {gpus.length > 0 && totalVramMb * 1024 * 1024 > file.sizeBytes && file.sizeBytes > 0 && (
                        <Chip
                          label={t('models.recommended')}
                          color="success"
                          size="small"
                          sx={{ height: 18, fontSize: '0.66rem', flexShrink: 0 }}
                        />
                      )}
                      {file.filename.toUpperCase().startsWith('BF16') && (
                        <Chip
                          label={t('models.multimodal')}
                          color="info"
                          size="small"
                          sx={{ height: 18, fontSize: '0.66rem', flexShrink: 0 }}
                        />
                      )}
                      <Typography
                        variant="caption"
                        sx={{
                          flexShrink: 0,
                          color: isMatrix ? matrixStyles.greenDim : theme.palette.text.disabled,
                          fontSize: '0.75rem',
                          fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                        }}
                      >
                        {file.sizeBytes > 0 ? file.sizeDisplay : '未知大小'}
                      </Typography>
                    </Box>
                    <Tooltip title={downloading ? '下载中...' : completed ? '已下载' : '下载'}>
                      <span>
                        <IconButton
                          size="small"
                          onClick={() => handleDownload(file)}
                          disabled={downloading || completed}
                          sx={{
                            ml: 1,
                            color: completed
                              ? isMatrix
                                ? matrixStyles.greenDim
                                : theme.palette.text.disabled
                              : isMatrix
                              ? matrixStyles.green
                              : theme.palette.primary.main,
                            '&:hover': {
                              bgcolor: isMatrix ? 'rgba(0,230,118,0.08)' : theme.palette.action.hover,
                              boxShadow: isMatrix ? `0 0 8px ${matrixStyles.greenGlow}` : 'none',
                            },
                            '&:disabled': { opacity: 0.35 },
                          }}
                        >
                          {downloading ? (
                            <CircularProgress size={15} />
                          ) : (
                            <DownloadIcon sx={{ fontSize: 17 }} />
                          )}
                        </IconButton>
                      </span>
                    </Tooltip>
                  </Box>
                );
              })}
            </Box>
          )}
          {downloadError && (
            <Typography variant="caption" sx={{ color: 'error.main', display: 'block', mt: 0.5 }}>
              {downloadError}
            </Typography>
          )}
        </Box>
      </Collapse>
    </Box>
  );
}
