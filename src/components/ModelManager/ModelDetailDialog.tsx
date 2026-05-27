import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Table,
  TableBody,
  TableCell,
  TableRow,
  Chip,
  Typography,
  Box,
} from '@mui/material';
import { Visibility as VisionIcon } from '@mui/icons-material';
import type { ModelInfo } from '../../types/model';
import { useI18n } from '../../i18n';

interface ModelDetailDialogProps {
  model: ModelInfo | null;
  open: boolean;
  onClose: () => void;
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

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <TableRow>
      <TableCell sx={{ fontWeight: 600, whiteSpace: 'nowrap', width: 120 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>{label}</Typography>
      </TableCell>
      <TableCell>
        {typeof value === 'string' ? (
          <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>{value}</Typography>
        ) : (
          value
        )}
      </TableCell>
    </TableRow>
  );
}

export default function ModelDetailDialog({ model, open, onClose }: ModelDetailDialogProps) {
  if (!model) return null;
  const t = useI18n((s) => s.t);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="h6" component="span">{t('dialog.modelDetail')}</Typography>
          {model.hasMmproj && (
            <Chip
              icon={<VisionIcon />}
              label={t('dialog.hasVision')}
              size="small"
              color="secondary"
              variant="outlined"
            />
          )}
        </Box>
      </DialogTitle>
      <DialogContent dividers>
        <Table size="small">
          <TableBody>
            <Row label={t('dialog.filename')} value={model.filename} />
            <Row label={t('dialog.filePath')} value={model.path} />
            <Row label={t('dialog.fileSize')} value={model.sizeDisplay} />
            <Row
              label={t('dialog.quantization')}
              value={
                model.quantization ? (
                  <Chip
                    label={model.quantization}
                    size="small"
                    color={quantColor(model.quantization)}
                    variant="outlined"
                  />
                ) : (
                  <Typography variant="body2" color="text.disabled">{t('common.unknown')}</Typography>
                )
              }
            />
            <Row
              label={t('dialog.parameters')}
              value={
                model.parameters ? (
                  <Chip label={model.parameters} size="small" color="primary" variant="outlined" />
                ) : (
                  <Typography variant="body2" color="text.disabled">{t('common.unknown')}</Typography>
                )
              }
            />
            <Row
              label={t('dialog.architecture')}
              value={
                model.architecture ? (
                  <Chip label={model.architecture} size="small" />
                ) : (
                  <Typography variant="body2" color="text.disabled">{t('common.unknown')}</Typography>
                )
              }
            />
            <Row label={t('dialog.modifiedTime')} value={model.modifiedTime} />
            <Row
              label={t('dialog.visionModel')}
              value={
                model.hasMmproj ? (
                  <Chip icon={<VisionIcon />} label={t('dialog.hasMmproj')} size="small" color="secondary" />
                ) : (
                  <Typography variant="body2" color="text.disabled">{t('common.no')}</Typography>
                )
              }
            />
          </TableBody>
        </Table>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} variant="contained">{t('common.close')}</Button>
      </DialogActions>
    </Dialog>
  );
}
