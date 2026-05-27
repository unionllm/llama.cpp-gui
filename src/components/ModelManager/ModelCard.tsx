import {
  Card,
  CardContent,
  CardActionArea,
  Typography,
  Box,
  Chip,
  Tooltip,
  Button,
} from '@mui/material';
import {
  Psychology as PsychologyIcon,
  Visibility as VisionIcon,
  Storage as StorageIcon,
  PlayArrow as PlayIcon,
  Tune as ConfigIcon,
} from '@mui/icons-material';
import type { ModelInfo } from '../../types/model';
import { useI18n } from '../../i18n';

interface ModelCardProps {
  model: ModelInfo;
  selected: boolean;
  onSelect: (model: ModelInfo) => void;
  onDoubleClick: (model: ModelInfo) => void;
  onRunModel?: (model: ModelInfo) => void;
  onConfigModel?: (model: ModelInfo) => void;
  isServerRunning?: boolean;
}

function getArchIcon(arch: string | null) {
  if (!arch) return <StorageIcon fontSize="large" />;
  const a = arch.toLowerCase();
  if (a.includes('llama') || a.includes('mistral') || a.includes('qwen')) {
    return <PsychologyIcon fontSize="large" />;
  }
  if (a.includes('clip') || a.includes('vision') || a.includes('vit')) {
    return <VisionIcon fontSize="large" />;
  }
  return <StorageIcon fontSize="large" />;
}

function quantColor(q: string | null): 'default' | 'success' | 'warning' | 'error' | 'info' {
  if (!q) return 'default';
  const upper = q.toUpperCase();
  if (upper.includes('Q8') || upper.includes('F16') || upper.includes('F32')) return 'success';
  if (upper.includes('Q6') || upper.includes('Q5')) return 'info';
  if (upper.includes('Q4')) return 'warning';
  if (upper.includes('Q3') || upper.includes('Q2')) return 'error';
  return 'default';
}

export default function ModelCard({ model, selected, onSelect, onDoubleClick, onRunModel, onConfigModel, isServerRunning }: ModelCardProps) {
  const t = useI18n((s) => s.t);

  return (
    <Card
      elevation={selected ? 4 : 1}
      sx={{
        border: '2px solid',
        borderColor: selected ? 'primary.main' : 'transparent',
        transition: 'all 0.2s',
        '&:hover': { borderColor: 'primary.light', elevation: 3 },
        height: '100%',
      }}
    >
      <CardActionArea
        onClick={() => onSelect(model)}
        onDoubleClick={() => onDoubleClick(model)}
        sx={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}
      >
        <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
          {/* 图标区 */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: 56,
              color: selected ? 'primary.main' : 'text.secondary',
            }}
          >
            {getArchIcon(model.architecture)}
            {model.hasMmproj && (
              <Tooltip title="包含视觉模型 (mmproj)">
                <VisionIcon fontSize="small" sx={{ ml: 0.5, color: 'secondary.main' }} />
              </Tooltip>
            )}
          </Box>

          {/* 文件名 */}
          <Tooltip title={model.filename}>
            <Typography
              variant="body2"
              sx={{
                wordBreak: 'break-all',
                lineHeight: 1.3,
                fontWeight: 600,
                textAlign: 'center',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                maxWidth: '100%',
              }}
            >
              {model.filename}
            </Typography>
          </Tooltip>

          {/* 标签行 */}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, justifyContent: 'center' }}>
            {model.quantization && (
              <Chip
                label={model.quantization}
                size="small"
                color={quantColor(model.quantization)}
                variant="outlined"
              />
            )}
            {model.parameters && (
              <Chip label={model.parameters} size="small" color="primary" variant="outlined" />
            )}
            {model.architecture && (
              <Chip label={model.architecture} size="small" variant="filled" />
            )}
          </Box>

          {/* 文件大小 */}
          <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center', display: 'block' }}>
            {model.sizeDisplay}
          </Typography>
        </CardContent>
      </CardActionArea>
      {/* 底部操作栏 */}
      {onRunModel && onConfigModel && (
      <Box
        sx={{
          px: 1,
          py: 0.75,
          display: 'flex',
          gap: 0.5,
          borderTop: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Button
          size="small"
          variant="contained"
          fullWidth
          startIcon={<PlayIcon fontSize="small" />}
          onClick={(e) => { e.stopPropagation(); onRunModel(model); }}
          disabled={isServerRunning}
          sx={{ fontSize: '0.7rem' }}
        >
          {isServerRunning ? t('models.running') : t('models.run')}
        </Button>
        <Button
          size="small"
          variant="outlined"
          fullWidth
          startIcon={<ConfigIcon fontSize="small" />}
          onClick={(e) => { e.stopPropagation(); onConfigModel(model); }}
          sx={{ fontSize: '0.7rem' }}
        >
          {t('models.configModel')}
        </Button>
      </Box>
      )}
    </Card>
  );
}
