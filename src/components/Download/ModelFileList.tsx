import { useState, useEffect } from 'react';
import { Box, Typography, Chip, IconButton, Tooltip, CircularProgress, useTheme } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import type { HfFileInfo } from '../../types/download';
import { useDownloadStore } from '../../store/useDownloadStore';
import { getSettings } from '../../services/settings';

interface ModelFileListProps {
  files: HfFileInfo[];
  modelId: string;
}

export default function ModelFileList({ files, modelId }: ModelFileListProps) {
  const startDownload = useDownloadStore((s) => s.startDownload);
  const downloadTasks = useDownloadStore((s) => s.downloadTasks);
  const [modelsDir, setModelsDir] = useState('');

  useEffect(() => {
    getSettings()
      .then((s) => setModelsDir(s.modelsDir ?? ''))
      .catch(() => {});
  }, []);

  const handleDownload = (file: HfFileInfo) => {
    // 取 repo 名称部分作为子目录（去掉 author/ 前缀）
    const modelFolder = modelId.includes('/')
      ? modelId.split('/').pop()!
      : modelId;
    const safeFolderName = modelFolder.replace(/[<>:\"/\\|?*]/g, '_');
    const targetDir = modelsDir ? `${modelsDir}/${safeFolderName}` : safeFolderName;
    startDownload(modelId, file.filename, targetDir);
  };

  const isFileDownloading = (filename: string) => {
    return downloadTasks.some(
      (t) => t.filename === filename && (t.status === 'downloading' || t.status === 'paused')
    );
  };

  if (files.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary" sx={{ py: 1, px: 2 }}>
        没有可下载的文件
      </Typography>
    );
  }

  // 过滤出 GGUF 文件
  const ggufFiles = files.filter((f) => f.filename.endsWith('.gguf'));
  const otherFiles = files.filter((f) => !f.filename.endsWith('.gguf'));

  return (
    <Box sx={{ py: 1 }}>
      {ggufFiles.length > 0 && (
        <>
          <Typography variant="caption" color="text.secondary" sx={{ px: 2, mb: 0.5, display: 'block' }}>
            GGUF 模型文件
          </Typography>
          {ggufFiles.map((file) => (
            <FileItem
              key={file.filename}
              file={file}
              isDownloading={isFileDownloading(file.filename)}
              onDownload={() => handleDownload(file)}
            />
          ))}
        </>
      )}
      {otherFiles.length > 0 && (
        <>
          <Typography variant="caption" color="text.secondary" sx={{ px: 2, mt: 1, mb: 0.5, display: 'block' }}>
            其他文件
          </Typography>
          {otherFiles.map((file) => (
            <FileItem
              key={file.filename}
              file={file}
              isDownloading={isFileDownloading(file.filename)}
              onDownload={() => handleDownload(file)}
            />
          ))}
        </>
      )}
    </Box>
  );
}

function FileItem({
  file,
  isDownloading,
  onDownload,
}: {
  file: HfFileInfo;
  isDownloading: boolean;
  onDownload: () => void;
}) {
  const theme = useTheme();

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        px: 2,
        py: 0.75,
        '&:hover': { bgcolor: theme.palette.action.hover },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1, minWidth: 0 }}>
        <Typography variant="body2" noWrap sx={{ flex: 1, minWidth: 0 }}>
          {file.filename}
        </Typography>
        {file.quantization && (
          <Chip
            label={file.quantization}
            size="small"
            sx={{ height: 20, fontSize: '0.7rem', flexShrink: 0 }}
            color="secondary"
            variant="outlined"
          />
        )}
        <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
          {file.sizeDisplay}
        </Typography>
      </Box>
      <Tooltip title={isDownloading ? '下载中' : '下载'}>
        <span>
          <IconButton
            size="small"
            onClick={onDownload}
            disabled={isDownloading}
            sx={{ ml: 1 }}
          >
            {isDownloading ? (
              <CircularProgress size={16} />
            ) : (
              <DownloadIcon sx={{ fontSize: 18 }} />
            )}
          </IconButton>
        </span>
      </Tooltip>
    </Box>
  );
}
