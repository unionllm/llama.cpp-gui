import { Box, Typography, useTheme } from '@mui/material';
import SmartToyIcon from '@mui/icons-material/SmartToy';

export default function ChatPlaceholder() {
  const theme = useTheme();

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        gap: 2,
      }}
    >
      <SmartToyIcon
        sx={{
          fontSize: 64,
          color: theme.palette.primary.main,
          opacity: 0.6,
        }}
      />
      <Typography
        variant="h5"
        sx={{
          color: theme.palette.text.secondary,
          fontWeight: 500,
        }}
      >
        开始新对话
      </Typography>
      <Typography
        variant="body2"
        sx={{
          color: theme.palette.text.disabled,
          maxWidth: 400,
          textAlign: 'center',
        }}
      >
        选择一个模型，然后开始与 AI 助手对话
      </Typography>
    </Box>
  );
}
