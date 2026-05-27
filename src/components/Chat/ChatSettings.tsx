import {
  Drawer,
  Box,
  Typography,
  Slider,
  TextField,
  Switch,
  FormControlLabel,
  Divider,
  useTheme,
  IconButton,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import SettingsIcon from '@mui/icons-material/Settings';
import { useChatStore } from '../../store/useChatStore';
import { useI18n } from '../../i18n';

interface ChatSettingsProps {
  open: boolean;
  onClose: () => void;
}

export default function ChatSettings({ open, onClose }: ChatSettingsProps) {
  const theme = useTheme();
  const chatSettings = useChatStore((s) => s.chatSettings);
  const updateChatSettings = useChatStore((s) => s.updateChatSettings);
  const t = useI18n((s) => s.t);

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            width: 320,
          },
        },
      }}
    >
      {/* 标题 */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 2.5,
          py: 2,
          borderBottom: `1px solid ${theme.palette.divider}`,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SettingsIcon sx={{ fontSize: 20, color: 'text.secondary' }} />
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            {t('chat.settings')}
          </Typography>
        </Box>
        <IconButton size="small" onClick={onClose}>
          <CloseIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Box>

      <Box sx={{ px: 2.5, py: 2, display: 'flex', flexDirection: 'column', gap: 3, overflow: 'auto' }}>
        {/* 生成参数 */}
        <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 600 }}>
          {t('chatSettings.generationParams')}
        </Typography>

        {/* Temperature */}
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
            <Typography variant="body2">Temperature</Typography>
            <Typography variant="body2" color="text.secondary">
              {chatSettings.temperature.toFixed(2)}
            </Typography>
          </Box>
          <Slider
            value={chatSettings.temperature}
            onChange={(_, value) => updateChatSettings({ temperature: value as number })}
            min={0}
            max={2}
            step={0.01}
            size="small"
          />
        </Box>

        {/* Top P */}
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
            <Typography variant="body2">Top P</Typography>
            <Typography variant="body2" color="text.secondary">
              {chatSettings.topP.toFixed(2)}
            </Typography>
          </Box>
          <Slider
            value={chatSettings.topP}
            onChange={(_, value) => updateChatSettings({ topP: value as number })}
            min={0}
            max={1}
            step={0.01}
            size="small"
          />
        </Box>

        {/* Top K */}
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
            <Typography variant="body2">Top K</Typography>
            <Typography variant="body2" color="text.secondary">
              {chatSettings.topK}
            </Typography>
          </Box>
          <Slider
            value={chatSettings.topK}
            onChange={(_, value) => updateChatSettings({ topK: value as number })}
            min={1}
            max={100}
            step={1}
            size="small"
          />
        </Box>

        {/* Max Tokens */}
        <Box>
          <Typography variant="body2" sx={{ mb: 0.5 }}>
            {t('chatSettings.maxTokens')}
          </Typography>
          <TextField
            type="number"
            size="small"
            fullWidth
            value={chatSettings.maxTokens}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (!isNaN(val) && val > 0) {
                updateChatSettings({ maxTokens: val });
              }
            }}
            slotProps={{
              htmlInput: { min: 1, max: 65536 },
            }}
          />
        </Box>

        <Divider />

        {/* 系统提示 */}
        <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 600 }}>
          {t('chatSettings.systemPrompt')}
        </Typography>
        <TextField
          multiline
          minRows={3}
          maxRows={8}
          fullWidth
          placeholder={t('chatSettings.systemPromptPlaceholder')}
          value={chatSettings.systemPrompt}
          onChange={(e) => updateChatSettings({ systemPrompt: e.target.value })}
          sx={{
            '& .MuiOutlinedInput-root': {
              fontSize: 13,
            },
          }}
        />

        <Divider />

        {/* 功能开关 */}
        <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 600 }}>
          {t('chatSettings.featureSwitches')}
        </Typography>

        <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mb: 1 }}>
          {t('chatSettings.displayMoved')}
        </Typography>

        <FormControlLabel
          control={
            <Switch
              checked={chatSettings.enableThinking}
              onChange={(e) => updateChatSettings({ enableThinking: e.target.checked })}
              size="small"
            />
          }
          label={
            <Typography variant="body2">{t('chatSettings.enableThinking')}</Typography>
          }
        />

        <FormControlLabel
          control={
            <Switch
              checked={chatSettings.enableWebSearch}
              onChange={(e) => updateChatSettings({ enableWebSearch: e.target.checked })}
              size="small"
            />
          }
          label={
            <Typography variant="body2">{t('chatSettings.enableWebSearch')}</Typography>
          }
        />
      </Box>
    </Drawer>
  );
}
