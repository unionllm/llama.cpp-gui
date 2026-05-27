import {
  Box,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Slider,
  Switch,
  FormControlLabel,
  Divider,
  Button,
  Alert,
  Chip,
  useTheme,
  Stack,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import {
  VoiceConfig,
  VoiceDepsStatus,
  WHISPER_MODELS,
  SUPPORTED_LANGUAGES,
  LANGUAGE_VOICES,
} from '../../services/voice';
import { useI18n } from '../../i18n';

interface VoiceSettingsProps {
  config: VoiceConfig;
  deps: VoiceDepsStatus | null;
  onChange: (cfg: VoiceConfig) => void;
  onCheckDeps: () => void;
}

export default function VoiceSettings({
  config,
  deps,
  onChange,
  onCheckDeps,
}: VoiceSettingsProps) {
  const theme = useTheme();
  const t = useI18n((s) => s.t);

  const update = (partial: Partial<VoiceConfig>) => {
    onChange({ ...config, ...partial });
  };

  const handleLanguageChange = (lang: string) => {
    const voice = LANGUAGE_VOICES[lang] ?? config.tts_voice;
    update({ language: lang, tts_voice: voice });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, p: 0.5 }}>
      {/* 依赖状态 */}
      <Box>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
          <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 600 }}>
            {t('voiceSettings.depsStatus')}
          </Typography>
          <Button size="small" onClick={onCheckDeps} variant="outlined">
            {t('voiceSettings.checkDeps')}
          </Button>
        </Stack>

        {deps ? (
          <Stack spacing={0.8}>
            <DepItem
              label="Python"
              ok={deps.python_available}
              detail={deps.python_version ?? t('voiceSettings.notInstalled')}
            />
            <DepItem
              label="faster-whisper"
              ok={deps.faster_whisper_available}
              detail={deps.faster_whisper_available ? t('voiceSettings.installed') : 'pip install faster-whisper'}
            />
            <DepItem
              label="edge-tts"
              ok={deps.edge_tts_available}
              detail={deps.edge_tts_available ? t('voiceSettings.installed') : 'pip install edge-tts'}
            />
            <DepItem
              label="ffmpeg"
              ok={deps.ffmpeg_available}
              detail={deps.ffmpeg_available ? t('voiceSettings.installed') : t('voiceSettings.installFfmpeg')}
            />

            {deps.missing.length > 0 && (
              <Alert severity="warning" sx={{ mt: 1, fontSize: '0.75rem' }}>
                <strong>{t('voiceSettings.missingDeps')}</strong>
                <br />
                {deps.missing.map((m) => (
                  <code key={m} style={{ display: 'block', marginTop: 2 }}>
                    {m}
                  </code>
                ))}
              </Alert>
            )}
          </Stack>
        ) : (
          <Typography variant="body2" color="text.disabled">
            {t('voiceSettings.checkDepsHint')}
          </Typography>
        )}
      </Box>

      <Divider />

      {/* 录音模式 */}
      <Box>
        <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 600, mb: 1 }}>
          {t('voiceSettings.recordingMode')}
        </Typography>
        <FormControl fullWidth size="small">
          <InputLabel>{t('voiceSettings.modeLabel')}</InputLabel>
          <Select
            value={config.mode}
            label={t('voiceSettings.modeLabel')}
            onChange={(e) => update({ mode: e.target.value })}
          >
            <MenuItem value="push_to_talk">{t('voiceSettings.pushToTalk')}</MenuItem>
            <MenuItem value="always_listen">{t('voiceSettings.alwaysListen')}</MenuItem>
          </Select>
        </FormControl>
      </Box>

      <Divider />

      {/* Whisper 设置 */}
      <Box>
        <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 600, mb: 1.5 }}>
          {t('voiceSettings.whisper')}
        </Typography>

        <Stack spacing={2}>
          <FormControl fullWidth size="small">
            <InputLabel>{t('voiceSettings.recognitionModel')}</InputLabel>
            <Select
              value={config.whisper_model}
              label={t('voiceSettings.recognitionModel')}
              onChange={(e) => update({ whisper_model: e.target.value })}
            >
              {WHISPER_MODELS.map((m) => (
                <MenuItem key={m.value} value={m.value}>
                  {m.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl fullWidth size="small">
            <InputLabel>{t('voiceSettings.recognitionLang')}</InputLabel>
            <Select
              value={config.language}
              label={t('voiceSettings.recognitionLang')}
              onChange={(e) => handleLanguageChange(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <MenuItem key={l.value} value={l.value}>
                  {l.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      </Box>

      <Divider />

      {/* TTS 设置 */}
      <Box>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
          <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 600 }}>
            {t('voiceSettings.tts')}
          </Typography>
          <FormControlLabel
            control={
              <Switch
                checked={config.tts_enabled}
                onChange={(e) => update({ tts_enabled: e.target.checked })}
                size="small"
                color="primary"
              />
            }
            label={<Typography variant="caption">{config.tts_enabled ? t('voiceSettings.enabled') : t('voiceSettings.disabled')}</Typography>}
            labelPlacement="start"
          />
        </Stack>

        {config.tts_enabled && (
          <Stack spacing={2}>
            {/* 语速 */}
            <Box>
              <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">
                  {t('voiceSettings.speed')}
                </Typography>
                <Chip
                  label={`${config.speed.toFixed(1)}x`}
                  size="small"
                  sx={{ fontSize: '0.7rem', height: 20 }}
                />
              </Stack>
              <Slider
                value={config.speed}
                min={0.5}
                max={2.0}
                step={0.1}
                onChange={(_, v) => update({ speed: v as number })}
                marks={[
                  { value: 0.5, label: '0.5×' },
                  { value: 1.0, label: '1×' },
                  { value: 2.0, label: '2×' },
                ]}
                sx={{ mt: 1 }}
              />
            </Box>

            {/* 声音名称 */}
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                {t('voiceSettings.voiceName')}
              </Typography>
              <Typography
                variant="caption"
                sx={{
                  px: 1.5,
                  py: 0.5,
                  borderRadius: 1,
                  bgcolor: theme.palette.action.hover,
                  fontFamily: 'monospace',
                  display: 'block',
                }}
              >
                {config.tts_voice ?? t('voiceSettings.default')}
              </Typography>
            </Box>

            {/* 声音克隆 */}
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                {t('voiceSettings.voiceClone')}
              </Typography>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography
                  variant="caption"
                  sx={{
                    flex: 1,
                    px: 1.5,
                    py: 0.75,
                    borderRadius: 1,
                    border: `1px solid ${theme.palette.divider}`,
                    color: config.voice_clone_path
                      ? theme.palette.text.primary
                      : theme.palette.text.disabled,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {config.voice_clone_path ?? t('voiceSettings.notSelected')}
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<FolderOpenIcon />}
                  onClick={() => {
                    /* TODO: Tauri 文件选择对话框 */
                  }}
                  sx={{ flexShrink: 0 }}
                >
                  {t('voiceSettings.browse')}
                </Button>
              </Stack>
            </Box>
          </Stack>
        )}
      </Box>
    </Box>
  );
}

function DepItem({ label, ok, detail }: { label: string; ok: boolean; detail: string }) {
  const theme = useTheme();
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      {ok ? (
        <CheckCircleIcon sx={{ fontSize: 16, color: theme.palette.success.main }} />
      ) : (
        <ErrorIcon sx={{ fontSize: 16, color: theme.palette.warning.main }} />
      )}
      <Typography variant="body2" sx={{ fontWeight: 500, minWidth: 120 }}>
        {label}
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ fontFamily: ok ? 'inherit' : 'monospace' }}>
        {detail}
      </Typography>
    </Stack>
  );
}
