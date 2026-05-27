import { Box, Card, CardContent, LinearProgress, Typography, useTheme } from '@mui/material';
import DeviceHubIcon from '@mui/icons-material/DeviceHub';
import { useServerStore } from '../../store/useServerStore';
import { useAppStore } from '../../store/useAppStore';
import { matrixStyles } from '../../theme';
import type { GpuInfo } from '../../types/server';
import { useI18n } from '../../i18n';

function getBarColor(status: GpuInfo['status']): 'success' | 'warning' | 'error' {
  switch (status) {
    case 'green':
      return 'success';
    case 'yellow':
      return 'warning';
    case 'red':
      return 'error';
    default:
      return 'success';
  }
}

function formatMb(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb} MB`;
}

function GpuCard({ gpu, globalCudaVersion }: { gpu: GpuInfo; globalCudaVersion: string | null }) {
  const theme = useTheme();
  const themeMode = useAppStore((s) => s.themeMode);
  const isMatrix = themeMode === 'matrix';
  const t = useI18n((s) => s.t);
  const vramPercent = gpu.vramTotalMb > 0
    ? (gpu.vramUsedMb / gpu.vramTotalMb) * 100
    : 0;
  const cudaVersion = gpu.cudaVersion ?? globalCudaVersion;

  return (
    <Card
      variant="outlined"
      sx={{
        backgroundImage: 'none',
        border: isMatrix ? `1px solid ${matrixStyles.border}` : undefined,
        boxShadow: isMatrix ? `0 0 12px ${matrixStyles.greenGlow}` : undefined,
        bgcolor: isMatrix ? matrixStyles.surface : undefined,
      }}
    >
      <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
        {/* GPU 名称 */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
          <DeviceHubIcon fontSize="small" sx={{ color: isMatrix ? matrixStyles.green : theme.palette.primary.main }} />
          <Typography
            variant="subtitle2"
            noWrap
            sx={{
              flex: 1,
              color: isMatrix ? matrixStyles.green : 'inherit',
              fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
            }}
          >
            {gpu.name}
          </Typography>
          <Typography
            variant="caption"
            sx={{
              color: isMatrix ? matrixStyles.greenDim : 'text.secondary',
              fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
            }}
          >
            GPU {gpu.index}
          </Typography>
          {cudaVersion && (
            <Typography
              variant="caption"
              sx={{
                color: isMatrix ? matrixStyles.greenDim : 'text.secondary',
                fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                bgcolor: isMatrix ? 'rgba(0,230,118,0.08)' : theme.palette.action.hover,
                px: 0.75,
                py: 0.25,
                borderRadius: 1,
                fontSize: '0.7rem',
              }}
            >
              CUDA {cudaVersion}
            </Typography>
          )}
        </Box>

        {/* VRAM 进度条 */}
        <Box sx={{ mb: 1 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
            <Typography
              variant="caption"
              sx={{
                color: isMatrix ? matrixStyles.greenDim : 'text.secondary',
                fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
              }}
            >
              {t('monitor.vram')}
            </Typography>
            <Typography
              variant="caption"
              sx={{
                color: isMatrix ? matrixStyles.greenDim : 'text.secondary',
                fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
              }}
            >
              {formatMb(gpu.vramUsedMb)} / {formatMb(gpu.vramTotalMb)}
            </Typography>
          </Box>
          <LinearProgress
            variant="determinate"
            value={vramPercent}
            color={getBarColor(gpu.status)}
            sx={{
              height: 8,
              borderRadius: 4,
            }}
          />
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
            <Typography
              variant="caption"
              sx={{
                color: isMatrix ? matrixStyles.greenDim : 'text.secondary',
                fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
              }}
            >
              显存温度：{gpu.memoryTemperature !== null ? `${gpu.memoryTemperature}°C` : 'N/A'}
            </Typography>
          </Box>
        </Box>

        {/* 利用率 */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
          <Typography
            variant="caption"
            sx={{
              color: isMatrix ? matrixStyles.greenDim : 'text.secondary',
              fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
            }}
          >
            {t('monitor.gpuUtilization')}
          </Typography>
          <Typography
            variant="caption"
            sx={{
              fontWeight: 700,
              fontSize: '1.1rem',
              color: isMatrix ? matrixStyles.green : theme.palette.text.primary,
              fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
              textShadow: isMatrix ? `0 0 8px ${matrixStyles.greenGlowStrong}` : 'none',
            }}
          >
            {gpu.utilizationPercent}%
          </Typography>
        </Box>
        <LinearProgress
          variant="determinate"
          value={gpu.utilizationPercent}
          color="primary"
          sx={{
            height: 4,
            borderRadius: 2,
            mb: 1,
          }}
        />

        {/* 温度 & 驱动 */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 0.5 }}>
          <Typography
            variant="caption"
            sx={{
              color: isMatrix ? matrixStyles.greenDim : 'text.secondary',
              fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
            }}
          >
            {gpu.temperature !== null ? `${t('monitor.temperatureLabel')} ${gpu.temperature}°C` : `${t('monitor.temperatureLabel')} N/A`}
            {gpu.memoryTemperature !== null ? ` / 显存: ${gpu.memoryTemperature}°C` : ''}
          </Typography>
          <Typography
            variant="caption"
            sx={{
              color: isMatrix ? matrixStyles.greenDim : 'text.secondary',
              fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
            }}
          >
            {t('monitor.driverLabel')} {gpu.driverVersion}
          </Typography>
        </Box>
      </CardContent>
    </Card>
  );
}

export default function GpuMonitor() {
  const theme = useTheme();
  const gpus = useServerStore((s) => s.gpus);
  const cudaVersion = useServerStore((s) => s.cudaVersion);
  const themeMode = useAppStore((s) => s.themeMode);
  const isMatrix = themeMode === 'matrix';
  const t = useI18n((s) => s.t);

  if (gpus.length === 0) {
    return (
      <Box
        sx={{
          p: 2,
          borderRadius: 2,
          bgcolor: isMatrix ? matrixStyles.surface : theme.palette.background.paper,
          border: `1px solid ${isMatrix ? matrixStyles.border : theme.palette.divider}`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          minHeight: 200,
          boxShadow: isMatrix ? `0 0 12px ${matrixStyles.greenGlow}` : 'none',
        }}
      >
        <DeviceHubIcon sx={{ fontSize: 48, color: isMatrix ? matrixStyles.greenDim : theme.palette.text.disabled, mb: 1 }} />
        <Typography
          variant="body2"
          sx={{
            color: isMatrix ? matrixStyles.greenDim : 'text.secondary',
            fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
          }}
        >
          {isMatrix ? '[WARN] GPU 未检测到' : t('monitor.noGpu')}
        </Typography>
        <Typography
          variant="caption"
          sx={{
            color: isMatrix ? matrixStyles.greenDim : 'text.disabled',
            fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
          }}
        >
          {isMatrix ? '// 请检查 NVIDIA 驱动或 Vulkan 状态 //' : t('monitor.noGpuHint')}
        </Typography>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        borderRadius: 2,
        bgcolor: isMatrix ? matrixStyles.surface : theme.palette.background.paper,
        border: `1px solid ${isMatrix ? matrixStyles.border : theme.palette.divider}`,
        p: 2,
        height: '100%',
        boxShadow: isMatrix ? `0 0 12px ${matrixStyles.greenGlow}` : 'none',
      }}
    >
      <Typography
        variant="subtitle2"
        gutterBottom
        sx={{
          fontWeight: 600,
          fontSize: 14,
          color: isMatrix ? matrixStyles.green : 'inherit',
          fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
          letterSpacing: isMatrix ? '0.05em' : 'inherit',
        }}
      >
        {isMatrix ? '> GPU 监控' : t('monitor.title')}
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {gpus.map((gpu) => (
          <GpuCard key={gpu.index} gpu={gpu} globalCudaVersion={cudaVersion} />
        ))}
      </Box>
    </Box>
  );
}
