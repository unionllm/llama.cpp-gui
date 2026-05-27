import { Grid, Box, Typography } from '@mui/material';
import ModelCard from './ModelCard';
import type { ModelInfo } from '../../types/model';
import { useI18n } from '../../i18n';

interface ModelGridProps {
  models: ModelInfo[];
  selectedModel: ModelInfo | null;
  onSelect: (model: ModelInfo) => void;
  onDoubleClick: (model: ModelInfo) => void;
  onRunModel?: (model: ModelInfo) => void;
  onConfigModel?: (model: ModelInfo) => void;
  isServerRunning?: boolean;
}

export default function ModelGrid({ models, selectedModel, onSelect, onDoubleClick, onRunModel, onConfigModel, isServerRunning }: ModelGridProps) {
  const t = useI18n((s) => s.t);
  if (models.length === 0) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200 }}>
        <Typography color="text.secondary">{t('models.noModels')}</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ overflow: 'auto', flex: 1, p: 1 }}>
      <Grid container spacing={2}>
        {models.map((model) => (
          <Grid key={model.path} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
            <ModelCard
              model={model}
              selected={selectedModel?.path === model.path}
              onSelect={onSelect}
              onDoubleClick={onDoubleClick}
              onRunModel={onRunModel}
              onConfigModel={onConfigModel}
              isServerRunning={isServerRunning}
            />
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}
