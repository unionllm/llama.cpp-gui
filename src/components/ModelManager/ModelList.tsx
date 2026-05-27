import { useState, useMemo } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Chip,
  Typography,
  Tooltip,
  Box,
  IconButton,
} from '@mui/material';
import {
  Visibility as VisionIcon,
  PlayArrow as PlayIcon,
  Tune as ConfigIcon,
} from '@mui/icons-material';
import type { ModelInfo } from '../../types/model';
import { useI18n } from '../../i18n';

type SortKey = 'filename' | 'sizeBytes' | 'modifiedTime';
type SortDir = 'asc' | 'desc';

interface ModelListProps {
  models: ModelInfo[];
  selectedModel: ModelInfo | null;
  onSelect: (model: ModelInfo) => void;
  onDoubleClick: (model: ModelInfo) => void;
  onRunModel?: (model: ModelInfo) => void;
  onConfigModel?: (model: ModelInfo) => void;
  isServerRunning?: boolean;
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

export default function ModelList({ models, selectedModel, onSelect, onDoubleClick, onRunModel, onConfigModel, isServerRunning }: ModelListProps) {
  const t = useI18n((s) => s.t);
  const [sortKey, setSortKey] = useState<SortKey>('filename');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const sorted = useMemo(() => {
    const arr = [...models];
    arr.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'filename') cmp = a.filename.localeCompare(b.filename);
      else if (sortKey === 'sizeBytes') cmp = a.sizeBytes - b.sizeBytes;
      else if (sortKey === 'modifiedTime') cmp = a.modifiedTime.localeCompare(b.modifiedTime);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return arr;
  }, [models, sortKey, sortDir]);

  if (models.length === 0) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200 }}>
        <Typography color="text.secondary">{t('models.noModels')}</Typography>
      </Box>
    );
  }

  return (
    <TableContainer sx={{ flex: 1, overflow: 'auto' }}>
      <Table stickyHeader size="small">
        <TableHead>
          <TableRow>
            <TableCell>
              <TableSortLabel
                active={sortKey === 'filename'}
                direction={sortKey === 'filename' ? sortDir : 'asc'}
                onClick={() => handleSort('filename')}
              >
                文件名
              </TableSortLabel>
            </TableCell>
            <TableCell align="right">
              <TableSortLabel
                active={sortKey === 'sizeBytes'}
                direction={sortKey === 'sizeBytes' ? sortDir : 'asc'}
                onClick={() => handleSort('sizeBytes')}
              >
                大小
              </TableSortLabel>
            </TableCell>
            <TableCell>量化类型</TableCell>
            <TableCell>参数量</TableCell>
            <TableCell>架构</TableCell>
            <TableCell>
              <TableSortLabel
                active={sortKey === 'modifiedTime'}
                direction={sortKey === 'modifiedTime' ? sortDir : 'asc'}
                onClick={() => handleSort('modifiedTime')}
              >
                修改时间
              </TableSortLabel>
            </TableCell>
            <TableCell sx={{ width: 100, px: 1 }}>操作</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {sorted.map((model) => {
            const isSelected = selectedModel?.path === model.path;
            return (
              <TableRow
                key={model.path}
                hover
                selected={isSelected}
                onClick={() => onSelect(model)}
                onDoubleClick={() => onDoubleClick(model)}
                sx={{ cursor: 'pointer' }}
              >
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Tooltip title={model.path}>
                      <Typography variant="body2" noWrap sx={{ maxWidth: 300 }}>
                        {model.filename}
                      </Typography>
                    </Tooltip>
                    {model.hasMmproj && (
                      <Tooltip title="包含视觉模型">
                        <VisionIcon fontSize="small" color="secondary" />
                      </Tooltip>
                    )}
                  </Box>
                </TableCell>
                <TableCell align="right">
                  <Typography variant="body2">{model.sizeDisplay}</Typography>
                </TableCell>
                <TableCell>
                  {model.quantization ? (
                    <Chip
                      label={model.quantization}
                      size="small"
                      color={quantColor(model.quantization)}
                      variant="outlined"
                    />
                  ) : (
                    <Typography variant="caption" color="text.disabled">-</Typography>
                  )}
                </TableCell>
                <TableCell>
                  {model.parameters ? (
                    <Chip label={model.parameters} size="small" color="primary" variant="outlined" />
                  ) : (
                    <Typography variant="caption" color="text.disabled">-</Typography>
                  )}
                </TableCell>
                <TableCell>
                  {model.architecture ? (
                    <Chip label={model.architecture} size="small" />
                  ) : (
                    <Typography variant="caption" color="text.disabled">-</Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Typography variant="caption" color="text.secondary">
                    {model.modifiedTime}
                  </Typography>
                </TableCell>
                <TableCell sx={{ width: 100, px: 1 }}>
                  <Box sx={{ display: 'flex', gap: 0.25 }}>
                    <Tooltip title={t('models.run')}>
                      <IconButton
                        size="small"
                        onClick={(e) => { e.stopPropagation(); onRunModel?.(model); }}
                        disabled={isServerRunning}
                        sx={{ p: 0.3 }}
                      >
                        <PlayIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={t('models.configModel')}>
                      <IconButton
                        size="small"
                        onClick={(e) => { e.stopPropagation(); onConfigModel?.(model); }}
                        sx={{ p: 0.3 }}
                      >
                        <ConfigIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Box>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
