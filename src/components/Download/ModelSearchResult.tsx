import { Box, Typography, Chip, Collapse, useTheme } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import DownloadIcon from '@mui/icons-material/Download';
import ThumbUpIcon from '@mui/icons-material/ThumbUp';
import type { HfModelResult } from '../../types/download';
import { useDownloadStore } from '../../store/useDownloadStore';
import ModelFileList from './ModelFileList';
import { useState } from 'react';

// 能力标签颜色映射
const capabilityColors: Record<string, 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'> = {
  Vision: 'secondary',
  Tools: 'info',
  Thinking: 'warning',
  Code: 'success',
};

const capabilitySx: Record<string, object> = {
  Vision: { bgcolor: 'rgba(156, 39, 176, 0.15)', color: '#ce93d8', borderColor: '#ce93d8' },
  Tools: { bgcolor: 'rgba(33, 150, 243, 0.15)', color: '#90caf9', borderColor: '#90caf9' },
  Thinking: { bgcolor: 'rgba(255, 152, 0, 0.15)', color: '#ffcc80', borderColor: '#ffcc80' },
  Code: { bgcolor: 'rgba(76, 175, 80, 0.15)', color: '#a5d6a7', borderColor: '#a5d6a7' },
};

function formatDownloads(num: number): string {
  if (num >= 1000 * 1000) return `${(num / (1000 * 1000)).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toString();
}

interface ModelSearchResultProps {
  model: HfModelResult;
}

export default function ModelSearchResult({ model }: ModelSearchResultProps) {
  const theme = useTheme();
  const selectedModel = useDownloadStore((s) => s.selectedModel);
  const modelFiles = useDownloadStore((s) => s.modelFiles);
  const isLoadingFiles = useDownloadStore((s) => s.isLoadingFiles);
  const selectModel = useDownloadStore((s) => s.selectModel);

  const isSelected = selectedModel?.id === model.id;
  const [expanded, setExpanded] = useState(false);

  const handleToggle = () => {
    if (!isSelected) {
      selectModel(model);
      setExpanded(true);
    } else {
      setExpanded(!expanded);
    }
  };

  return (
    <Box
      sx={{
        borderRadius: 1,
        border: `1px solid ${theme.palette.divider}`,
        bgcolor: theme.palette.background.paper,
        overflow: 'hidden',
        transition: 'border-color 0.2s',
        '&:hover': {
          borderColor: theme.palette.primary.main,
        },
        ...(isSelected && {
          borderColor: theme.palette.primary.main,
        }),
      }}
    >
      {/* 主内容区 */}
      <Box
        onClick={handleToggle}
        sx={{
          p: 2,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
        }}
      >
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {/* 模型名称 */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
            <Typography variant="subtitle2" noWrap>
              <Box component="span" sx={{ color: 'primary.main' }}>
                {model.author}
              </Box>
              <Box component="span" sx={{ color: 'text.secondary', mx: 0.5 }}>/</Box>
              <Box component="span">{model.modelName}</Box>
            </Typography>
          </Box>

          {/* 统计信息 */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <DownloadIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
              <Typography variant="caption" color="text.secondary">
                {formatDownloads(model.downloads)}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <ThumbUpIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
              <Typography variant="caption" color="text.secondary">
                {model.likes}
              </Typography>
            </Box>
          </Box>

          {/* 标签和能力 */}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
            {model.capabilities.map((cap) => (
              <Chip
                key={cap}
                label={cap}
                size="small"
                variant="outlined"
                color={capabilityColors[cap] || 'default'}
                sx={{
                  height: 22,
                  fontSize: '0.7rem',
                  ...(capabilitySx[cap] || {}),
                }}
              />
            ))}
            {model.tags
              .filter((t) => t === 'gguf')
              .map((tag) => (
                <Chip
                  key={tag}
                  label={tag.toUpperCase()}
                  size="small"
                  sx={{ height: 22, fontSize: '0.7rem' }}
                  color="primary"
                  variant="filled"
                />
              ))}
          </Box>
        </Box>

        {/* 展开图标 */}
        <Box sx={{ flexShrink: 0, ml: 1 }}>
          {expanded && isSelected ? (
            <ExpandLessIcon sx={{ color: 'text.secondary' }} />
          ) : (
            <ExpandMoreIcon sx={{ color: 'text.secondary' }} />
          )}
        </Box>
      </Box>

      {/* 文件列表（展开时） */}
      <Collapse in={expanded && isSelected} timeout="auto">
        <Box sx={{ borderTop: `1px solid ${theme.palette.divider}` }}>
          {isLoadingFiles ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 1, px: 2 }}>
              加载文件列表...
            </Typography>
          ) : (
            <ModelFileList files={modelFiles} modelId={model.id} />
          )}
        </Box>
      </Collapse>
    </Box>
  );
}
