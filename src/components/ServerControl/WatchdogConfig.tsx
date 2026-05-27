import { Box, FormControlLabel, Switch, Typography, useTheme } from '@mui/material';
import PetsIcon from '@mui/icons-material/Pets';
import { useServerStore } from '../../store/useServerStore';
import * as serverService from '../../services/server';

export default function WatchdogConfig() {
  const theme = useTheme();
  const watchdogEnabled = useServerStore((s) => s.watchdogEnabled);
  const setWatchdogEnabled = useServerStore((s) => s.setWatchdogEnabled);

  const handleToggle = async (enabled: boolean) => {
    try {
      await serverService.setWatchdog(enabled);
      setWatchdogEnabled(enabled);
    } catch (e) {
      console.error('Failed to toggle watchdog', e);
    }
  };

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        p: 2,
        borderRadius: 2,
        bgcolor: theme.palette.background.paper,
        border: `1px solid ${theme.palette.divider}`,
      }}
    >
      <PetsIcon color={watchdogEnabled ? 'primary' : 'disabled'} />
      <Box sx={{ flex: 1 }}>
        <Typography variant="subtitle2">Watchdog 看门狗</Typography>
        <Typography variant="caption" color="text.secondary">
          服务器崩溃时自动重启
        </Typography>
      </Box>
      <FormControlLabel
        control={
          <Switch
            checked={watchdogEnabled}
            onChange={(e) => handleToggle(e.target.checked)}
          />
        }
        label={watchdogEnabled ? '已启用' : '已禁用'}
        labelPlacement="start"
      />
    </Box>
  );
}
