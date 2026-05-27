import { useState } from 'react';
import { Box, Collapse, IconButton, Typography, useTheme, keyframes } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import PsychologyIcon from '@mui/icons-material/Psychology';
import { useI18n } from '../../i18n';

const pulseAnimation = keyframes`
  0% { opacity: 0.6; }
  50% { opacity: 1; }
  100% { opacity: 0.6; }
`;

interface ThinkingBlockProps {
  content: string;
  isStreaming?: boolean;
  defaultExpanded?: boolean;
}

export default function ThinkingBlock({ content, isStreaming = false, defaultExpanded = false }: ThinkingBlockProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const theme = useTheme();
  const t = useI18n((s) => s.t);

  return (
    <Box
      sx={{
        mb: 1,
        borderRadius: 1,
        border: `1px solid ${theme.palette.divider}`,
        overflow: 'hidden',
      }}
    >
      {/* 标题栏 */}
      <Box
        onClick={() => setExpanded(!expanded)}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          px: 1.5,
          py: 0.75,
          cursor: 'pointer',
          bgcolor: theme.palette.mode === 'dark'
            ? 'rgba(129, 140, 248, 0.08)'
            : 'rgba(99, 102, 241, 0.06)',
          '&:hover': {
            bgcolor: theme.palette.mode === 'dark'
              ? 'rgba(129, 140, 248, 0.14)'
              : 'rgba(99, 102, 241, 0.1)',
          },
          userSelect: 'none',
        }}
      >
        <PsychologyIcon
          sx={{
            fontSize: 16,
            color: theme.palette.primary.main,
            animation: isStreaming ? `${pulseAnimation} 1.5s ease-in-out infinite` : 'none',
          }}
        />
        <Typography
          variant="caption"
          sx={{
            color: theme.palette.primary.main,
            fontWeight: 500,
            flex: 1,
          }}
        >
          {isStreaming ? t('thinking.thinking') : t('thinking.title')}
        </Typography>
        <IconButton size="small" sx={{ p: 0.25 }}>
          {expanded ? (
            <ExpandLessIcon sx={{ fontSize: 16 }} />
          ) : (
            <ExpandMoreIcon sx={{ fontSize: 16 }} />
          )}
        </IconButton>
      </Box>

      {/* 内容 */}
      <Collapse in={expanded}>
        <Box
          sx={{
            px: 1.5,
            py: 1,
            bgcolor: theme.palette.mode === 'dark'
              ? 'rgba(129, 140, 248, 0.04)'
              : 'rgba(99, 102, 241, 0.02)',
            fontFamily: 'monospace',
            fontSize: 13,
            lineHeight: 1.6,
            color: theme.palette.text.secondary,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            maxHeight: 400,
            overflow: 'auto',
          }}
        >
          {content}
        </Box>
      </Collapse>
    </Box>
  );
}
