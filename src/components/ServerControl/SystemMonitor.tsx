import {
  Box,
  LinearProgress,
  Paper,
  Typography,
  Divider,
  useTheme,
} from '@mui/material';
import MemoryIcon from '@mui/icons-material/Memory';
import StorageIcon from '@mui/icons-material/Storage';
import SpeedIcon from '@mui/icons-material/Speed';
import BoltIcon from '@mui/icons-material/Bolt';
import { useServerStore } from '../../store/useServerStore';
import { useI18n } from '../../i18n';
import { useAppStore } from '../../store/useAppStore';
import { matrixStyles } from '../../theme';

// ── 工具函数 ──────────────────────────────────────────────────────

function getProgressColor(percent: number): 'success' | 'warning' | 'error' {
  if (percent >= 85) return 'error';
  if (percent >= 60) return 'warning';
  return 'success';
}

function formatMb(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb} MB`;
}

function formatGb(gb: number): string {
  if (gb >= 1024) return `${(gb / 1024).toFixed(2)} TB`;
  return `${gb.toFixed(1)} GB`;
}

// ── 单个监控行（紧凑）────────────────────────────────────────────

interface MonitorRowProps {
  icon: React.ReactNode;
  label: string;
  percent: number;
  usedLabel: string;
  totalLabel: string;
  extra?: string;
}

function MonitorRow({ icon, label, percent, usedLabel, totalLabel, extra }: MonitorRowProps) {
  const color = getProgressColor(percent);
  const themeMode = useAppStore((s) => s.themeMode);
  const isMatrix = themeMode === 'matrix';

  return (
    <Box sx={{ mb: 1.5, '&:last-child': { mb: 0 } }}>
      {/* 标签行 */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
        <Box sx={{ color: 'primary.main', display: 'flex', alignItems: 'center' }}>
          {icon}
        </Box>
        <Typography
          variant="caption"
          sx={{
            fontWeight: 600,
            flex: 1,
            fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
            color: isMatrix ? matrixStyles.green : 'inherit',
          }}
        >
          {label}
        </Typography>
        <Typography
          variant="caption"
          sx={{
            fontWeight: 700,
            color:
              color === 'error'
                ? 'error.main'
                : color === 'warning'
                ? 'warning.main'
                : 'success.main',
          }}
        >
          {percent.toFixed(1)}%
        </Typography>
      </Box>

      {/* 进度条 */}
      <LinearProgress
        variant="determinate"
        value={Math.min(percent, 100)}
        color={color}
        sx={{
          height: 5,
          borderRadius: 2.5,
          mb: 0.5,
          ...(isMatrix && {
            '& .MuiLinearProgress-bar': {
              boxShadow: `0 0 6px ${matrixStyles.green}`,
            },
          }),
        }}
      />

      {/* 用量 */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography
          variant="caption"
          sx={{
            color: isMatrix ? matrixStyles.greenDim : 'text.secondary',
            fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
          }}
        >
          {usedLabel} / {totalLabel}
        </Typography>
        {extra && (
          <Typography
            variant="caption"
            sx={{
              color: isMatrix ? matrixStyles.greenDim : 'text.secondary',
              fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
            }}
          >
            {extra}
          </Typography>
        )}
      </Box>
    </Box>
  );
}

// ── 组件1: 系统信息卡片 ───────────────────────────────────────────

export function SystemInfoCard() {
  const sysmon = useServerStore((s) => s.systemMonitor);
  const theme = useTheme();
  const t = useI18n((s) => s.t);
  const themeMode = useAppStore((s) => s.themeMode);
  const isMatrix = themeMode === 'matrix';

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundImage: 'none',
        border: isMatrix ? `1px solid ${matrixStyles.border}` : undefined,
        boxShadow: isMatrix ? `0 0 12px ${matrixStyles.greenGlow}` : undefined,
        bgcolor: isMatrix ? matrixStyles.surface : undefined,
      }}
    >
      <Typography
        variant="subtitle2"
        sx={{
          mb: 1.5,
          color: isMatrix ? matrixStyles.green : theme.palette.text.primary,
          fontWeight: 600,
          fontSize: 14,
          fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
          letterSpacing: isMatrix ? '0.05em' : 'inherit',
        }}
      >
        {isMatrix ? '> SYSTEM_MONITOR' : t('monitor.systemMonitor')}
      </Typography>

      <Box sx={{ flex: 1 }}>
        {/* CPU */}
        <MonitorRow
          icon={<SpeedIcon sx={{ fontSize: 16 }} />}
          label="CPU"
          percent={sysmon.cpuUsagePercent}
          usedLabel={`${sysmon.cpuUsagePercent.toFixed(1)}%`}
          totalLabel="100%"
          extra={sysmon.cpuTemperature != null ? `${sysmon.cpuTemperature.toFixed(0)}°C` : undefined}
        />

        <Divider sx={{ my: 1 }} />

        {/* 内存 */}
        <MonitorRow
          icon={<MemoryIcon sx={{ fontSize: 16 }} />}
          label={t('monitor.memory')}
          percent={sysmon.memoryUsagePercent}
          usedLabel={formatMb(sysmon.memoryUsedMb)}
          totalLabel={formatMb(sysmon.memoryTotalMb)}
        />

        <Divider sx={{ my: 1 }} />

        {/* 磁盘 */}
        <MonitorRow
          icon={<StorageIcon sx={{ fontSize: 16 }} />}
          label={t('monitor.disk')}
          percent={sysmon.diskUsagePercent}
          usedLabel={formatGb(sysmon.diskUsedGb)}
          totalLabel={formatGb(sysmon.diskTotalGb)}
          extra={`R: ${sysmon.diskReadSpeedMb.toFixed(1)} / W: ${sysmon.diskWriteSpeedMb.toFixed(1)} MB/s`}
        />
      </Box>
    </Paper>
  );
}

// ── 组件2: Token 统计卡片 ─────────────────────────────────────────

function formatTokenCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  if (n > 0) return `${n}`;
  return '--';
}

export function TokenStatsCard() {
  const tokenStats = useServerStore((s) => s.tokenStats);
  const currentPromptTokens = useServerStore((s) => s.currentPromptTokens);
  const currentCompletionTokens = useServerStore((s) => s.currentCompletionTokens);
  const isActive = tokenStats.lastUpdateTime > 0;
  const hasRealtime = currentPromptTokens > 0 || currentCompletionTokens > 0;
  const totalTokens = tokenStats.totalPromptTokens + tokenStats.totalCompletionTokens;
  const theme = useTheme();
  const t = useI18n((s) => s.t);
  const themeMode = useAppStore((s) => s.themeMode);
  const isMatrix = themeMode === 'matrix';

  return (
    <Paper
      variant="outlined"
      sx={{
        px: 2,
        py: 1,
        height: '100%',
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
        backgroundImage: 'none',
        border: isMatrix ? `1px solid ${matrixStyles.border}` : undefined,
        boxShadow: isMatrix ? `0 0 12px ${matrixStyles.greenGlow}` : undefined,
        bgcolor: isMatrix ? matrixStyles.surface : undefined,
        overflow: 'hidden',
      }}
    >
      {/* 标题 */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexShrink: 0 }}>
        <BoltIcon sx={{ fontSize: 18, color: isMatrix ? matrixStyles.green : theme.palette.primary.main }} />
        <Typography
          variant="subtitle2"
          sx={{
            color: isMatrix ? matrixStyles.green : theme.palette.text.primary,
            fontWeight: 600,
            fontSize: 14,
            fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
            letterSpacing: isMatrix ? '0.05em' : 'inherit',
            whiteSpace: 'nowrap',
          }}
        >
          {isMatrix ? '> TOKEN_STATS' : t('monitor.tokenSpeed')}
        </Typography>
        {isActive && (
          <Box
            sx={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              bgcolor: 'success.main',
              animation: 'pulse 1.5s infinite',
              '@keyframes pulse': {
                '0%, 100%': { opacity: 1 },
                '50%': { opacity: 0.3 },
              },
            }}
          />
        )}
      </Box>

      <Divider orientation="vertical" flexItem />

      {/* 当前速度（大字体） */}
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5, flexShrink: 0 }}>
        <Typography
          variant="h4"
          sx={{
            fontWeight: 700,
            lineHeight: 1,
            color: isActive
              ? isMatrix
                ? matrixStyles.green
                : theme.palette.primary.main
              : theme.palette.text.disabled,
            fontVariantNumeric: 'tabular-nums',
            fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
            textShadow: isActive && isMatrix ? `0 0 16px ${matrixStyles.greenGlowStrong}` : 'none',
          }}
        >
          {isActive ? tokenStats.currentSpeed.toFixed(1) : '--'}
        </Typography>
        <Typography
          variant="caption"
          sx={{
            color: isMatrix ? matrixStyles.greenDim : 'text.secondary',
            fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
          }}
        >
          tokens/s
        </Typography>
      </Box>

      <Divider orientation="vertical" flexItem />

      {/* 累计统计 */}
      <Box sx={{ display: 'flex', gap: 2, flex: 1, minWidth: 0 }}>
        <Box>
          <Typography variant="caption" sx={{ display: 'block', color: isMatrix ? matrixStyles.greenDim : 'text.secondary', fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit', lineHeight: 1.3 }}>
            {isMatrix ? 'in' : t('monitor.inputTokens')}
          </Typography>
          <Typography variant="caption" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: isMatrix ? matrixStyles.green : 'inherit', fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit', lineHeight: 1.3 }}>
            {formatTokenCount(tokenStats.totalPromptTokens)}
          </Typography>
        </Box>
        <Box>
          <Typography variant="caption" sx={{ display: 'block', color: isMatrix ? matrixStyles.greenDim : 'text.secondary', fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit', lineHeight: 1.3 }}>
            {isMatrix ? 'out' : t('monitor.outputTokens')}
          </Typography>
          <Typography variant="caption" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: isMatrix ? matrixStyles.green : 'inherit', fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit', lineHeight: 1.3 }}>
            {formatTokenCount(tokenStats.totalCompletionTokens)}
          </Typography>
        </Box>
        <Box>
          <Typography variant="caption" sx={{ display: 'block', color: isMatrix ? matrixStyles.greenDim : 'text.secondary', fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit', lineHeight: 1.3 }}>
            {isMatrix ? 'total' : t('monitor.totalTokens')}
          </Typography>
          <Typography variant="caption" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: isMatrix ? matrixStyles.green : 'inherit', fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit', lineHeight: 1.3 }}>
            {formatTokenCount(totalTokens)}
          </Typography>
        </Box>
        <Box>
          <Typography variant="caption" sx={{ display: 'block', color: isMatrix ? matrixStyles.greenDim : 'text.secondary', fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit', lineHeight: 1.3 }}>
            {isMatrix ? 'avg' : t('monitor.avgSpeed')}
          </Typography>
          <Typography variant="caption" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: isMatrix ? matrixStyles.green : 'inherit', fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit', lineHeight: 1.3 }}>
            {isActive ? `${tokenStats.averageSpeed.toFixed(1)} t/s` : '--'}
          </Typography>
        </Box>
      </Box>

      {/* 实时数据（当前请求） */}
      <Divider orientation="vertical" flexItem />
      <Box sx={{ display: 'flex', gap: 2, flexShrink: 0 }}>
        <Box>
          <Typography variant="caption" sx={{ display: 'block', color: isMatrix ? matrixStyles.greenDim : 'text.secondary', fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit', lineHeight: 1.3 }}>
            {isMatrix ? 'rt_in' : t('monitor.realtimeInput')}
          </Typography>
          <Typography variant="caption" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: hasRealtime ? (isMatrix ? matrixStyles.green : theme.palette.primary.main) : theme.palette.text.disabled, fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit', lineHeight: 1.3 }}>
            {hasRealtime ? currentPromptTokens.toLocaleString() : '--'}
          </Typography>
        </Box>
        <Box>
          <Typography variant="caption" sx={{ display: 'block', color: isMatrix ? matrixStyles.greenDim : 'text.secondary', fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit', lineHeight: 1.3 }}>
            {isMatrix ? 'rt_out' : t('monitor.realtimeOutput')}
          </Typography>
          <Typography variant="caption" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: hasRealtime ? (isMatrix ? matrixStyles.green : theme.palette.primary.main) : theme.palette.text.disabled, fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit', lineHeight: 1.3, ...(hasRealtime && isMatrix ? { textShadow: `0 0 8px ${matrixStyles.greenGlow}` } : {}) }}>
            {hasRealtime ? currentCompletionTokens.toLocaleString() : '--'}
          </Typography>
        </Box>
      </Box>
    </Paper>
  );
 }

// ── 兼容默认导出（保留原接口）─────────────────────────────────────

export default function SystemMonitor() {
  const t = useI18n((s) => s.t);
  return (
    <Box
      sx={{
        borderRadius: 2,
        p: 2,
      }}
    >
      <Typography
        variant="subtitle2"
        gutterBottom
        sx={{
          fontWeight: 600,
          fontSize: 14,
        }}
      >
        {t('monitor.systemMonitor')}
      </Typography>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr 1fr',
            sm: 'repeat(2, 1fr)',
          },
          gap: 1.5,
        }}
      >
        <SystemInfoCard />
        <TokenStatsCard />
      </Box>
    </Box>
  );
}
