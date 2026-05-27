import { Box, Typography, LinearProgress, IconButton, Tooltip, useTheme } from '@mui/material';
import PauseIcon from '@mui/icons-material/Pause';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import CancelIcon from '@mui/icons-material/Cancel';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import type { DownloadTask } from '../../types/download';
import { useDownloadStore } from '../../store/useDownloadStore';

function formatSpeed(bytesPerSec: number): string {
  if (bytesPerSec <= 0) return '';
  if (bytesPerSec >= 1024 * 1024) {
    return `${(bytesPerSec / (1024 * 1024)).toFixed(2)} MB/s`;
  }
  return `${(bytesPerSec / 1024).toFixed(1)} KB/s`;
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${bytes} B`;
}

interface DownloadTaskItemProps {
  task: DownloadTask;
}

export default function DownloadTaskItem({ task }: DownloadTaskItemProps) {
  const theme = useTheme();
  const pauseDownload = useDownloadStore((s) => s.pauseDownload);
  const resumeDownload = useDownloadStore((s) => s.resumeDownload);
  const cancelDownload = useDownloadStore((s) => s.cancelDownload);

  const isActive = task.status === 'downloading';
  const isPaused = task.status === 'paused';
  const isCompleted = task.status === 'completed';
  const isError = task.status === 'error';

  const progressColor = isError
    ? 'error'
    : isCompleted
      ? 'success'
      : 'primary';

  return (
    <Box
      sx={{
        p: 1.5,
        borderRadius: 1,
        border: `1px solid ${theme.palette.divider}`,
        bgcolor: theme.palette.background.paper,
        mb: 1,
      }}
    >
      {/* 文件名和状态图标 */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flex: 1, minWidth: 0 }}>
          {isCompleted && <CheckCircleIcon sx={{ fontSize: 18, color: 'success.main' }} />}
          {isError && <ErrorIcon sx={{ fontSize: 18, color: 'error.main' }} />}
          <Typography
            variant="body2"
            noWrap
            sx={{ fontWeight: 500 }}
          >
            {task.filename}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0 }}>
          {isActive && (
            <Tooltip title="暂停">
              <IconButton size="small" onClick={() => pauseDownload(task.id)}>
                <PauseIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>
          )}
          {isPaused && (
            <Tooltip title="恢复">
              <IconButton size="small" onClick={() => resumeDownload(task.id)}>
                <PlayArrowIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>
          )}
          {!isCompleted && (
            <Tooltip title="取消">
              <IconButton size="small" onClick={() => cancelDownload(task.id)}>
                <CancelIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </Box>

      {/* 进度条 */}
      {(isActive || isPaused) && (
        <LinearProgress
          variant={task.totalBytes > 0 ? 'determinate' : 'indeterminate'}
          value={task.totalBytes > 0 ? task.progressPercent : undefined}
          color={progressColor}
          sx={{ height: 6, borderRadius: 3, mb: 0.5 }}
        />
      )}
      {isCompleted && (
        <LinearProgress
          variant="determinate"
          value={100}
          color="success"
          sx={{ height: 6, borderRadius: 3, mb: 0.5 }}
        />
      )}
      {isError && (
        <LinearProgress
          variant="determinate"
          value={task.totalBytes > 0 ? task.progressPercent : 0}
          color="error"
          sx={{ height: 6, borderRadius: 3, mb: 0.5 }}
        />
      )}

      {/* 详细信息 */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="caption" color="text.secondary">
          {task.totalBytes > 0
            ? `${formatSize(task.downloadedBytes)} / ${formatSize(task.totalBytes)}`
            : task.downloadedBytes > 0
              ? formatSize(task.downloadedBytes)
              : ''}
          {isActive && task.speedBytesPerSec > 0 && ` · ${formatSpeed(task.speedBytesPerSec)}`}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {isCompleted ? '已完成'
            : isError ? `错误: ${task.error || '未知'}`
            : isPaused ? '已暂停'
            : task.totalBytes > 0 ? `${task.progressPercent.toFixed(1)}%`
            : task.downloadedBytes > 0 ? '下载中...'
            : ''}
        </Typography>
      </Box>
    </Box>
  );
}
