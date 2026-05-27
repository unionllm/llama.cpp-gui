import { useState, useRef, useCallback } from 'react';
import {
  Box,
  TextField,
  IconButton,
  Tooltip,
  Typography,
  useTheme,
  Button,
  Chip,
} from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import StopIcon from '@mui/icons-material/Stop';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import type { Attachment } from '../../types/chat';
import { useI18n } from '../../i18n';
import { useAppStore } from '../../store/useAppStore';
import { matrixStyles } from '../../theme';
import { open } from '@tauri-apps/plugin-dialog';
import { invoke } from '@tauri-apps/api/core';

interface ChatInputProps {
  onSend: (content: string, attachments?: Attachment[]) => void;
  onStop: () => void;
  isStreaming: boolean;
  disabled?: boolean;
  initialContent?: string | null;
  onInitialContentConsumed?: () => void;
}

export default function ChatInput({ onSend, onStop, isStreaming, disabled = false, initialContent, onInitialContentConsumed }: ChatInputProps) {
  const theme = useTheme();
  const t = useI18n((s) => s.t);
  const themeMode = useAppStore((s) => s.themeMode);
  const isMatrix = themeMode === 'matrix';
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const textFieldRef = useRef<HTMLTextAreaElement>(null);

  // Watch for external content changes (e.g., editing a message)
  const prevInitialRef = useRef<string | null | undefined>(undefined);
  if (initialContent !== undefined && initialContent !== prevInitialRef.current) {
    prevInitialRef.current = initialContent;
    if (initialContent !== null) {
      setInput(initialContent);
      onInitialContentConsumed?.();
      // Focus the input after setting content
      setTimeout(() => textFieldRef.current?.focus(), 0);
    }
  }

  const handleSend = useCallback(() => {
    const trimmed = input.trim();
    if (!trimmed && attachments.length === 0) return;
    onSend(trimmed, attachments.length > 0 ? attachments : undefined);
    setInput('');
    setAttachments([]);
  }, [input, onSend, attachments]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!isStreaming && !disabled) {
          handleSend();
        }
      }
    },
    [handleSend, isStreaming, disabled]
  );

  const hasContent = input.trim() || attachments.length > 0;

  // Pick files using Tauri dialog
  const handlePickFiles = useCallback(async () => {
    try {
      const selected = await open({
        title: t('chat.selectFiles'),
        multiple: true,
        filters: [
          { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'] },
          { name: 'Text', extensions: ['txt', 'md', 'json', 'js', 'ts', 'py', 'rs', 'go', 'java', 'c', 'cpp', 'h', 'yaml', 'yml', 'toml', 'xml', 'html', 'css', 'sh', 'bat', 'ps1'] },
          { name: 'All Files', extensions: ['*'] },
        ],
      });

      if (!selected) return;
      const paths = Array.isArray(selected) ? selected : [selected];

      const newAttachments: Attachment[] = [];

      for (const filePath of paths) {
        if (typeof filePath !== 'string') continue;
        const name = filePath.split(/[\\/]/).pop() || 'file';
        const ext = (name.split('.').pop() || '').toLowerCase();

        // Check if it's an image
        const imageExts = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'];
        if (imageExts.includes(ext)) {
          try {
            const dataUrl = await invoke<string>('read_file_as_base64', { path: filePath });
            newAttachments.push({
              id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              type: 'image',
              name,
              path: filePath,
              base64: dataUrl,
            });
          } catch (err) {
            console.error('Failed to read image file:', err);
          }
        } else {
          // Treat as text file
          try {
            const textContent = await invoke<string>('read_text_file', { path: filePath });
            newAttachments.push({
              id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              type: 'file',
              name,
              path: filePath,
              base64: textContent,
            });
          } catch (err) {
            console.error('Failed to read text file:', err);
          }
        }
      }

      if (newAttachments.length > 0) {
        setAttachments((prev) => [...prev, ...newAttachments]);
      }
    } catch (err) {
      console.error('File picker error:', err);
    }
  }, [t]);

  // Remove an attachment
  const handleRemoveAttachment = useCallback((id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const hasAttachments = attachments.length > 0;

  return (
    <Box
      sx={{
        borderTop: `1px solid ${theme.palette.divider}`,
        bgcolor: isMatrix
          ? 'rgba(5,5,5,0.92)'
          : theme.palette.mode === 'dark'
          ? 'rgba(15,15,15,0.85)'
          : 'rgba(255,255,255,0.85)',
        backdropFilter: 'blur(12px)',
        px: { xs: 2, sm: 3, md: 4 },
        py: 2,
        fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
      }}
    >
      {/* 输入区域 */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 1,
          bgcolor: isMatrix
            ? 'rgba(10,10,10,0.8)'
            : theme.palette.mode === 'dark'
            ? '#1a1a1a'
            : '#f5f5f5',
          borderRadius: isMatrix ? 2 : 2.5,
          px: 1.5,
          py: 1,
          border: `1px solid ${isMatrix ? matrixStyles.border : theme.palette.divider}`,
          transition: 'all 150ms ease',
          '&:focus-within': {
            borderColor: isMatrix ? matrixStyles.green : theme.palette.primary.main,
            boxShadow: isMatrix
              ? `0 0 0 2px ${matrixStyles.greenGlow}, 0 0 12px ${matrixStyles.greenGlow}`
              : `0 0 0 3px ${theme.palette.mode === 'dark' ? 'rgba(13,147,115,0.15)' : 'rgba(13,147,115,0.12)'}`,
          },
          fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
        }}
      >

        {/* 附件按钮 */}
        <Tooltip title={t('chat.uploadFile')}>
          <Box sx={{ pb: 0.5 }}>
            <IconButton
              size="small"
              onClick={handlePickFiles}
              disabled={isStreaming}
              sx={{
                color: isMatrix ? matrixStyles.green : theme.palette.text.secondary,
                opacity: isStreaming ? 0.3 : 0.7,
                '&:hover': { opacity: 1 },
              }}
            >
              <AttachFileIcon sx={{ fontSize: 20 }} />
            </IconButton>
          </Box>
        </Tooltip>

        {/* 文本输入 */}
        <TextField
          inputRef={textFieldRef}
          multiline
          minRows={1}
          maxRows={6}
          fullWidth
          placeholder={t('chat.placeholder')}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          variant="standard"
          sx={{
            '& .MuiInputBase-root': {
              fontSize: 14,
              py: 0.75,
              '&:before': { display: 'none' },
              '&:after': { display: 'none' },
            },
            '& .MuiInputBase-input': {
              lineHeight: 1.6,
              color: isMatrix ? matrixStyles.green : theme.palette.text.primary,
              fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
              caretColor: isMatrix ? matrixStyles.green : 'inherit',
            },
          }}
        />

        {/* 发送/停止按钮 */}
        <Box sx={{ pb: 0.5 }}>
          {isStreaming ? (
            <Tooltip title={t('chat.stop')}>
              <Button
                variant="outlined"
                color="error"
                size="small"
                onClick={onStop}
                startIcon={<StopIcon sx={{ fontSize: 16 }} />}
                sx={{
                  minWidth: 'auto',
                  fontSize: 12,
                  py: 0.5,
                  px: 1.5,
                  borderRadius: 2,
                  fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                  borderColor: isMatrix ? 'rgba(255,82,82,0.5)' : undefined,
                }}
              >
                {t('chat.stopShort')}
              </Button>
            </Tooltip>
          ) : (
            <Tooltip title={t('chat.send') + ' (Enter)'}>
              <IconButton
                color="primary"
                onClick={handleSend}
                disabled={!hasContent || disabled}
                sx={{
                  bgcolor: hasContent
                    ? isMatrix
                      ? 'rgba(0,230,118,0.15)'
                      : theme.palette.primary.main
                    : 'transparent',
                  color: hasContent
                    ? isMatrix
                      ? matrixStyles.green
                      : '#fff'
                    : theme.palette.text.disabled,
                  border: hasContent && isMatrix ? `1px solid ${matrixStyles.greenDim}` : 'none',
                  boxShadow: hasContent && isMatrix ? `0 0 10px ${matrixStyles.greenGlow}` : 'none',
                  '&:hover': {
                    bgcolor: hasContent
                      ? isMatrix
                        ? 'rgba(0,230,118,0.25)'
                        : theme.palette.primary.dark
                      : 'transparent',
                    boxShadow: hasContent && isMatrix ? `0 0 16px ${matrixStyles.greenGlowStrong}` : 'none',
                  },
                  '&.Mui-disabled': {
                    bgcolor: 'transparent',
                    color: theme.palette.text.disabled,
                    border: 'none',
                    boxShadow: 'none',
                  },
                  transition: 'all 150ms ease',
                }}
              >
                <SendIcon sx={{ fontSize: 20 }} />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </Box>

      {/* 附件预览 chips */}
      {hasAttachments && (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1,
            px: { xs: 2, sm: 3, md: 4 },
            pb: 1,
            mt: -1,
          }}
        >
          {attachments.map((att) => (
            <Chip
              key={att.id}
              label={att.name}
              onDelete={() => handleRemoveAttachment(att.id)}
              size="small"
              variant="outlined"
              icon={att.type === 'image' ? <Box component="img" src={att.base64} sx={{ width: 18, height: 18, borderRadius: 0.5, objectFit: 'cover' }} /> : undefined}
              sx={{
                fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                borderColor: isMatrix ? matrixStyles.border : undefined,
                color: isMatrix ? matrixStyles.green : undefined,
                '& .MuiChip-deleteIcon': {
                  color: isMatrix ? matrixStyles.greenDim : undefined,
                },
              }}
            />
          ))}
        </Box>
      )}

      {/* 提示文本 */}
      <Typography
        variant="caption"
        sx={{
          display: 'block',
          textAlign: 'center',
          mt: 0.75,
          color: isMatrix ? matrixStyles.greenDim : theme.palette.text.disabled,
          fontSize: 11,
          fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
          letterSpacing: isMatrix ? '0.05em' : 'inherit',
        }}
      >
        {isMatrix ? `> ${t('chat.sendHint')}` : t('chat.sendHint')}
      </Typography>
    </Box>
  );
}
