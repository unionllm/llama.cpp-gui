import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Divider,
  Chip,
  useTheme,
  CircularProgress,
} from '@mui/material';
import { useServerStore } from '../../store/useServerStore';
import { getRunningModelInfo } from '../../services/server';
import type { RunningModelInfo } from '../../services/server';
import { useI18n } from '../../i18n';

interface ModelInfoDialogProps {
  open: boolean;
  onClose: () => void;
}

export default function ModelInfoDialog({ open, onClose }: ModelInfoDialogProps) {
  const theme = useTheme();
  const t = useI18n((s) => s.t);
  const config = useServerStore((s) => s.config);
  const status = useServerStore((s) => s.status);
  const [info, setInfo] = useState<RunningModelInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const formatValue = (value: string | number | null | undefined, fallback?: string): string => {
    if (value === null || value === undefined || value === '') return fallback || t('modelInfo.notFetched');
    return String(value);
  };

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError('');
    const host = config.host === '0.0.0.0' ? '127.0.0.1' : config.host;
    getRunningModelInfo(host, config.port)
      .then((data) => {
        setInfo(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(String(err));
        setLoading(false);
      });
  }, [open, config.host, config.port]);

  const rows = info
    ? [
        { label: t('modelInfo.modelName'), value: info.model },
        { label: t('modelInfo.filePath'), value: info.filePath },
        { label: t('modelInfo.contextSize'), value: info.contextSize ? `${info.contextSize.toLocaleString()} tokens` : null },
        { label: t('modelInfo.trainingContext'), value: info.trainingContext ? `${info.trainingContext.toLocaleString()} tokens` : null },
        { label: t('modelInfo.modelSize'), value: info.modelSize },
        { label: t('modelInfo.parameters'), value: info.parameters },
        { label: t('modelInfo.embeddingSize'), value: formatValue(info.embeddingSize) },
        { label: t('modelInfo.vocabSize'), value: formatValue(info.vocabularySize) },
        { label: t('modelInfo.vocabType'), value: formatValue(info.vocabularyType) },
        { label: t('modelInfo.parallelSlots'), value: formatValue(info.parallelSlots) },
        { label: t('modelInfo.buildInfo'), value: formatValue(info.buildInfo) },
      ]
    : [];

  const runtimeParams = [
    { label: t('modelInfo.serverUrl'), value: `http://${config.host}:${config.port}` },
    { label: t('modelInfo.backend'), value: status.backendName || config.backendPath?.split(/[\\/]/).pop() || 'llama-server' },
    { label: t('modelInfo.gpuLayers'), value: String(config.gpuLayers) },
    { label: t('modelInfo.contextLen'), value: config.contextSize.toLocaleString() },
    { label: t('modelInfo.temperature'), value: String(config.temperature) },
    { label: t('modelInfo.topP'), value: `${config.topP} / ${config.topK}` },
    { label: t('modelInfo.minP'), value: String(config.minP) },
    { label: t('modelInfo.repeatPenalty'), value: String(config.repeatPenalty) },
  ];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            {t('modelInfo.title')}
          </Typography>
          <Chip
            label={status.running ? t('modelInfo.running') : t('modelInfo.stopped')}
            color={status.running ? 'success' : 'default'}
            size="small"
            variant="outlined"
          />
        </Box>
      </DialogTitle>
      <DialogContent dividers>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={32} />
          </Box>
        ) : error ? (
          <Typography color="error" variant="body2">
            {t('modelInfo.fetchFailed')}{error}
          </Typography>
        ) : info ? (
          <>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1, color: theme.palette.primary.main }}>
              {t('modelInfo.detailSection')}
            </Typography>
            {rows.map((row) =>
              row.value ? (
                <Box
                  key={row.label}
                  sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75, borderBottom: `1px solid ${theme.palette.divider}` }}
                >
                  <Typography variant="body2" color="text.secondary" sx={{ mr: 2 }}>
                    {row.label}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{ textAlign: 'right', fontFamily: 'monospace', fontSize: 12, maxWidth: '60%', wordBreak: 'break-all' }}
                  >
                    {row.value}
                  </Typography>
                </Box>
              ) : null
            )}

            <Divider sx={{ my: 2 }} />

            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1, color: theme.palette.primary.main }}>
              {t('modelInfo.paramSection')}
            </Typography>
            {runtimeParams.map((row) => (
              <Box
                key={row.label}
                sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75, borderBottom: `1px solid ${theme.palette.divider}` }}
              >
                <Typography variant="body2" color="text.secondary">
                  {row.label}
                </Typography>
                <Typography variant="body2" sx={{ textAlign: 'right', fontFamily: 'monospace', fontSize: 12 }}>
                  {row.value}
                </Typography>
              </Box>
            ))}
          </>
        ) : (
          <Typography variant="body2" color="text.secondary">
            {t('modelInfo.notAvailable')}
          </Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('modelInfo.close')}</Button>
      </DialogActions>
    </Dialog>
  );
}
