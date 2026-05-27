import { useEffect, useRef, useState } from 'react';
import { Box, Button, TextField, Typography, useTheme, InputAdornment } from '@mui/material';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import SearchIcon from '@mui/icons-material/Search';
import { useServerStore } from '../../store/useServerStore';
import { useAppStore } from '../../store/useAppStore';
import { useI18n } from '../../i18n';
import { matrixStyles } from '../../theme';

export default function ServerLogs() {
  const theme = useTheme();
  const logs = useServerStore((s) => s.logs);
  const clearLogs = useServerStore((s) => s.clearLogs);
  const themeMode = useAppStore((s) => s.themeMode);
  const isMatrix = themeMode === 'matrix';
  const t = useI18n((s) => s.t);
  const [searchText, setSearchText] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const autoScrollRef = useRef(true);

  const isError = (line: string) => {
    return /\berror\b|\bfailed\b|\bexception\b|\bfatal\b|exited with code/i.test(line);
  };

  const isWarn = (line: string) => {
    return /\bwarn\b|\bwarning\b/i.test(line);
  };

  // 自动滚到底部
  useEffect(() => {
    if (autoScrollRef.current && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs]);

  const handleScroll = () => {
    if (!containerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    // 如果用户手动向上滚动，关闭自动滚动
    autoScrollRef.current = scrollHeight - scrollTop - clientHeight < 50;
  };

  const filteredLogs = searchText
    ? logs.filter((line) => line.toLowerCase().includes(searchText.toLowerCase()))
    : logs;

  const getLineStyle = (line: string) => {
    if (isError(line)) {
      if (isMatrix) {
        return {
          color: '#ff6b6b',
          backgroundColor: 'rgba(255, 107, 107, 0.1)',
          borderRadius: '2px',
          padding: '0 4px',
          margin: '0 -4px',
        };
      }
      return {
        color: theme.palette.error.main,
        backgroundColor: theme.palette.mode === 'dark'
          ? 'rgba(244, 67, 54, 0.12)'
          : 'rgba(244, 67, 54, 0.08)',
        borderRadius: '2px',
        padding: '0 4px',
        margin: '0 -4px',
      };
    }
    if (isWarn(line)) {
      if (isMatrix) {
        return { color: matrixStyles.greenDim };
      }
      return { color: theme.palette.warning.main };
    }
    if (isMatrix) return { color: matrixStyles.green };
    return { color: theme.palette.text.primary };
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 2,
        bgcolor: isMatrix ? matrixStyles.surface : theme.palette.background.paper,
        border: `1px solid ${isMatrix ? matrixStyles.border : theme.palette.divider}`,
        height: '100%',
        minHeight: 200,
        boxShadow: isMatrix ? `0 0 12px ${matrixStyles.greenGlow}` : 'none',
      }}
    >
      {/* 头部 */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          p: 1.5,
          borderBottom: `1px solid ${isMatrix ? matrixStyles.border : theme.palette.divider}`,
        }}
      >
        <Typography
          variant="subtitle2"
          sx={{
            flex: 1,
            fontWeight: 600,
            color: isMatrix ? matrixStyles.green : 'inherit',
            fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
            letterSpacing: isMatrix ? '0.05em' : 'inherit',
          }}
        >
          {isMatrix ? '> SYSTEM_LOGS' : t('server.logs')}
        </Typography>

        <TextField
          size="small"
          placeholder={t('server.logsSearch')}
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
          sx={{ width: 200 }}
        />

        <Button
          size="small"
          variant="outlined"
          startIcon={<DeleteSweepIcon />}
          onClick={clearLogs}
          sx={{
            fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
            borderColor: isMatrix ? matrixStyles.border : undefined,
            color: isMatrix ? matrixStyles.greenDim : 'inherit',
            '&:hover': {
              borderColor: isMatrix ? matrixStyles.greenDim : undefined,
              bgcolor: isMatrix ? 'rgba(0,230,118,0.05)' : undefined,
            },
          }}
        >
          {isMatrix ? 'CLR' : t('server.logsClear')}
        </Button>
      </Box>

      {/* 日志内容 */}
      <Box
        ref={containerRef}
        onScroll={handleScroll}
        className={isMatrix ? 'matrix-scanlines' : undefined}
        sx={{
          flex: 1,
          overflow: 'auto',
          p: 1.5,
          bgcolor: isMatrix ? '#020202' : theme.palette.mode === 'dark' ? '#0a0a0a' : '#fafafa',
          fontFamily: isMatrix
            ? matrixStyles.fontStack
            : '"SF Mono", "Fira Code", "Source Code Pro", Consolas, monospace',
          fontSize: 12,
          lineHeight: 1.6,
          position: 'relative',
          '&::after': isMatrix
            ? {
                content: '""',
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,230,118,0.015) 2px, rgba(0,230,118,0.015) 4px)',
                pointerEvents: 'none',
              }
            : undefined,
        }}
      >
        {filteredLogs.length === 0 ? (
          <Typography
            variant="body2"
            color="text.disabled"
            sx={{ textAlign: 'center', py: 4 }}
          >
            {t('server.logsEmpty')}
          </Typography>
        ) : (
          filteredLogs.map((line, i) => (
            <Box
              key={i}
              component="pre"
              sx={() => ({
                margin: 0,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-all',
                ...getLineStyle(line),
              })}
            >
              {line}
            </Box>
          ))
        )}
      </Box>

      {/* 底部信息 */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          px: 1.5,
          py: 0.5,
          borderTop: `1px solid ${isMatrix ? matrixStyles.border : theme.palette.divider}`,
        }}
      >
        <Typography
          variant="caption"
          sx={{
            color: isMatrix ? matrixStyles.greenDim : 'text.disabled',
            fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
          }}
        >
          {isMatrix
            ? `records: ${filteredLogs.length}${searchText ? ' | filter=ON' : ''} | autoscroll=${autoScrollRef.current ? '1' : '0'}`
            : `${t('server.logsLines')}: ${filteredLogs.length}${searchText ? ` | ${t('server.logsFiltering')}` : ''} | ${t('server.logsAutoScroll')}: ${autoScrollRef.current ? t('common.on') : t('common.off')}`}
        </Typography>
      </Box>
    </Box>
  );
}
