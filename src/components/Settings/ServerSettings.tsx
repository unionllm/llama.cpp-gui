import {
  Card,
  CardContent,
  Typography,
  TextField,
  Switch,
  FormControlLabel,
  Box,
  Stack,
  Divider,
  Slider,
} from '@mui/material';
import type { AppSettings } from '../../types/settings';
import { useI18n } from '../../i18n';

interface ServerSettingsProps {
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
}

export default function ServerSettings({ settings, onChange }: ServerSettingsProps) {
  const t = useI18n((s) => s.t);

  // ── 对数刻度映射 ────────────────────────────────
  const CTX_MIN = 512;
  const CTX_MAX = 262144;
  const LOG_MIN = Math.log(CTX_MIN);
  const LOG_MAX = Math.log(CTX_MAX);

  const sliderToContext = (v: number) => Math.round(Math.exp(LOG_MIN + (LOG_MAX - LOG_MIN) * v / 100));
  const contextToSlider = (ctx: number) => Math.round((Math.log(Math.max(CTX_MIN, Math.min(CTX_MAX, ctx))) - LOG_MIN) / (LOG_MAX - LOG_MIN) * 100);

  const contextMarks = [
    { value: 0, label: '512' },
    { value: 20, label: '2K' },
    { value: 40, label: '4K' },
    { value: 60, label: '16K' },
    { value: 80, label: '64K' },
    { value: 100, label: '262K' },
  ];

  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
          {t('settings.serverDefaults')}
        </Typography>
        <Divider sx={{ mb: 2 }} />

        <Stack spacing={3}>
          {/* 默认绑定地址 */}
          <TextField
            fullWidth
            size="small"
            label={t('serverSettings.defaultHost')}
            value={settings.defaultHost || '127.0.0.1'}
            onChange={(e) => onChange({ defaultHost: e.target.value })}
            helperText={t('serverSettings.defaultHostHelper')}
          />

          {/* 默认 API 端口 */}
          <TextField
            label={t('settings.apiPort')}
            type="number"
            size="small"
            fullWidth
            value={settings.apiPort}
            onChange={(e) => onChange({ apiPort: parseInt(e.target.value, 10) || 8080 })}
            slotProps={{ htmlInput: { min: 1024, max: 65535 } }}
          />

          {/* 默认上下文长度 */}
          <Box>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              {t('settings.contextSize')}: {settings.defaultContextSize}
            </Typography>
            <Slider
              value={contextToSlider(settings.defaultContextSize)}
              min={0}
              max={100}
              step={1}
              marks={contextMarks}
              valueLabelDisplay="auto"
              valueLabelFormat={(v) => {
                const ctx = sliderToContext(v);
                return ctx >= 1024 ? `${(ctx / 1024).toFixed(ctx >= 65536 ? 0 : 1)}K` : String(ctx);
              }}
              onChange={(_, v) => onChange({ defaultContextSize: sliderToContext(v as number) })}
            />
          </Box>

          {/* 默认线程数 */}
          <Box>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              {t('settings.threads')}: {settings.defaultThreads}
            </Typography>
            <Slider
              value={settings.defaultThreads}
              min={1}
              max={128}
              step={1}
              marks={[
                { value: 1, label: '1' },
                { value: 8, label: '8' },
                { value: 16, label: '16' },
                { value: 32, label: '32' },
                { value: 64, label: '64' },
                { value: 128, label: '128' },
              ]}
              valueLabelDisplay="auto"
              onChange={(_, v) => onChange({ defaultThreads: v as number })}
            />
          </Box>

          {/* ── Watchdog 配置 ───────────────────── */}
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1, color: 'text.secondary' }}>
              Watchdog
            </Typography>
            <Stack spacing={2}>
              <FormControlLabel
                control={
                  <Switch
                    checked={settings.watchdogEnabled}
                    onChange={(e) => onChange({ watchdogEnabled: e.target.checked })}
                    color="primary"
                  />
                }
                label={
                  <Box>
                    <Typography variant="body1">{t('settings.watchdog')}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {t('settings.watchdogDesc')}
                    </Typography>
                  </Box>
                }
              />
              {settings.watchdogEnabled && (
                <TextField
                  label={t('settings.watchdogDelayLabel')}
                  type="number"
                  size="small"
                  value={settings.watchdogDelay}
                  onChange={(e) => onChange({ watchdogDelay: parseInt(e.target.value, 10) || 30 })}
                  slotProps={{ htmlInput: { min: 1, max: 300 } }}
                  helperText={t('settings.watchdogDelayHelper')}
                />
              )}
            </Stack>
          </Box>

          <Divider />

          {/* ── 展示开关 ───────────────────────── */}
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1, color: 'text.secondary' }}>
              {t('display.toggles')}
            </Typography>
            <Stack spacing={1}>
              <FormControlLabel
                control={
                  <Switch
                    checked={settings.showThinking}
                    onChange={(e) => onChange({ showThinking: e.target.checked })}
                    size="small"
                  />
                }
                label={
                  <Box>
                    <Typography variant="body2">{t('display.showThinking')}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {t('display.showThinkingDesc')}
                    </Typography>
                  </Box>
                }
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={settings.expandThinking}
                    onChange={(e) => onChange({ expandThinking: e.target.checked })}
                    size="small"
                    disabled={!settings.showThinking}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body2">{t('display.expandThinking')}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {t('display.expandThinkingDesc')}
                    </Typography>
                  </Box>
                }
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={settings.showRawOutput}
                    onChange={(e) => onChange({ showRawOutput: e.target.checked })}
                    size="small"
                  />
                }
                label={
                  <Box>
                    <Typography variant="body2">{t('display.showRawOutput')}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {t('display.showRawOutputDesc')}
                    </Typography>
                  </Box>
                }
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={settings.showVerboseLogs}
                    onChange={(e) => onChange({ showVerboseLogs: e.target.checked })}
                    size="small"
                  />
                }
                label={
                  <Box>
                    <Typography variant="body2">{t('display.showVerboseLogs')}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {t('display.showVerboseLogsDesc')}
                    </Typography>
                  </Box>
                }
              />
            </Stack>
          </Box>

          <Divider />

          {/* ── 开发者开关 ─────────────────────── */}
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1, color: 'text.secondary' }}>
              {t('developer.toggles')}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
              {t('developer.desc')}
            </Typography>
            <Stack spacing={1}>
              <FormControlLabel
                control={
                  <Switch
                    checked={settings.cpuMoE}
                    onChange={(e) => onChange({ cpuMoE: e.target.checked })}
                    size="small"
                  />
                }
                label={
                  <Box>
                    <Typography variant="body2">{t('developer.cpuMoE')}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {t('developer.cpuMoEDesc')}
                    </Typography>
                  </Box>
                }
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={settings.verbose}
                    onChange={(e) => onChange({ verbose: e.target.checked })}
                    size="small"
                  />
                }
                label={
                  <Box>
                    <Typography variant="body2">{t('developer.verbose')}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {t('developer.verboseDesc')}
                    </Typography>
                  </Box>
                }
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={settings.embeddings}
                    onChange={(e) => onChange({ embeddings: e.target.checked })}
                    size="small"
                  />
                }
                label={
                  <Box>
                    <Typography variant="body2">{t('developer.embeddings')}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {t('developer.embeddingsDesc')}
                    </Typography>
                  </Box>
                }
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={settings.contBatching}
                    onChange={(e) => onChange({ contBatching: e.target.checked })}
                    size="small"
                  />
                }
                label={
                  <Box>
                    <Typography variant="body2">{t('developer.contBatching')}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {t('developer.contBatchingDesc')}
                    </Typography>
                  </Box>
                }
              />
            </Stack>
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}
