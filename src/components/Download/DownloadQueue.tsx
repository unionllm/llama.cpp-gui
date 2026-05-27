import { Box, Typography } from '@mui/material';
import { useDownloadStore } from '../../store/useDownloadStore';
import DownloadTaskItem from './DownloadTaskItem';

export default function DownloadQueue() {
  const downloadTasks = useDownloadStore((s) => s.downloadTasks);

  const activeTasks = downloadTasks.filter(
    (t) => t.status === 'downloading' || t.status === 'paused'
  );
  const completedTasks = downloadTasks.filter((t) => t.status === 'completed');
  const errorTasks = downloadTasks.filter((t) => t.status === 'error');

  if (downloadTasks.length === 0) {
    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          py: 8,
        }}
      >
        <Typography color="text.secondary" variant="body1">
          没有下载任务
        </Typography>
        <Typography color="text.disabled" variant="body2" sx={{ mt: 0.5 }}>
          搜索模型并选择文件开始下载
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }}>
      {/* 活跃下载 */}
      {activeTasks.length > 0 && (
        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle2" sx={{ mb: 1, color: 'text.secondary' }}>
            活跃下载 ({activeTasks.length})
          </Typography>
          {activeTasks.map((task) => (
            <DownloadTaskItem key={task.id} task={task} />
          ))}
        </Box>
      )}

      {/* 错误任务 */}
      {errorTasks.length > 0 && (
        <Box sx={{ mb: 3 }}>
          <Typography variant="subtitle2" sx={{ mb: 1, color: 'error.main' }}>
            下载错误 ({errorTasks.length})
          </Typography>
          {errorTasks.map((task) => (
            <DownloadTaskItem key={task.id} task={task} />
          ))}
        </Box>
      )}

      {/* 已完成 */}
      {completedTasks.length > 0 && (
        <Box>
          <Typography variant="subtitle2" sx={{ mb: 1, color: 'success.main' }}>
            已完成 ({completedTasks.length})
          </Typography>
          {completedTasks.map((task) => (
            <DownloadTaskItem key={task.id} task={task} />
          ))}
        </Box>
      )}
    </Box>
  );
}
