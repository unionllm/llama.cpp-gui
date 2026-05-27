import { useRef, useEffect, useCallback } from 'react';
import { Box, Typography, Chip, useTheme } from '@mui/material';
import { useVirtualizer } from '@tanstack/react-virtual';
import MessageBubble from './MessageBubble';
import type { Message } from '../../types/chat';
import { useAppStore } from '../../store/useAppStore';
import { useI18n } from '../../i18n';
import { matrixStyles } from '../../theme';

// 根据消息内容长度估算高度：基准 48px + 每字符约 0.5px（含换行和 Markdown 开销）
function estimateMessageHeight(msg: Message): number {
  const baseHeight = 80;
  const contentLen = (msg.content?.length || 0) + (msg.thinking?.length || 0);
  // 用户消息较简单，助手消息含 Markdown 渲染额外空间
  const overhead = msg.role === 'assistant' ? 60 : 20;
  // 每字符约 0.3px，加上附件的固定高度
  const charHeight = contentLen * 0.3;
  return Math.max(baseHeight, Math.round(baseHeight + charHeight + overhead));
}

interface MessageListProps {
  messages: Message[];
  isStreaming: boolean;
  modelName?: string;
  onShowModelInfo?: () => void;
  onEditMessage?: (message: Message) => void;
  onRetryMessage?: (message: Message) => void;
  onDeleteMessage?: (message: Message) => void;
  onSelectPrompt?: (prompt: string) => void;
}

export default function MessageList({ messages, isStreaming, modelName, onShowModelInfo, onEditMessage, onRetryMessage, onDeleteMessage, onSelectPrompt }: MessageListProps) {
  const theme = useTheme();
  const themeMode = useAppStore((s) => s.themeMode);
  const isMatrix = themeMode === 'matrix';
  const t = useI18n((s) => s.t);
  const bottomRef = useRef<HTMLDivElement>(null);
  const parentRef = useRef<HTMLDivElement>(null);

  // 内容感知的估计高度函数
  const estimateSize = useCallback((index: number) => {
    const msg = messages[index];
    if (!msg) return 120;
    return estimateMessageHeight(msg);
  }, [messages]);

  const virtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => parentRef.current,
    estimateSize,
    measureElement: (el) => el.getBoundingClientRect().height,
    overscan: 5,
  });

  // 新消息加入（非流式内容更新）时测量一次
  // 流式结束时（isStreaming 从 true → false）也测量一次
  useEffect(() => {
    if (!isStreaming) {
      virtualizer.measure();
    }
  }, [isStreaming, virtualizer]);

  // 自动滚动到底部：仅当用户未主动向上滚动时才触发
  const isNearBottom = useRef(true);
  useEffect(() => {
    const el = parentRef.current;
    if (!el) return;
    const handleScroll = () => {
      const threshold = 120;
      isNearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < threshold;
    };
    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => el.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (messages.length > 0 && isNearBottom.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  }, [messages.length, isStreaming]);

  // 空状态
  if (messages.length === 0) {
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
        <Box
          sx={{
            width: 56,
            height: 56,
            borderRadius: isMatrix ? '4px' : '16px',
            bgcolor: isMatrix
              ? 'rgba(0,230,118,0.06)'
              : theme.palette.mode === 'dark'
              ? 'rgba(255,255,255,0.06)'
              : 'rgba(0,0,0,0.04)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: isMatrix ? `1px solid ${matrixStyles.border}` : 'none',
            boxShadow: isMatrix ? `0 0 16px ${matrixStyles.greenGlow}` : 'none',
          }}
        >
          <Box
            component="img"
            src="/logo.png"
            alt="UnioLLM"
            sx={{
              width: 32,
              height: 32,
              filter: isMatrix ? `drop-shadow(0 0 4px ${matrixStyles.greenGlowStrong})` : 'none',
            }}
          />
        </Box>
        <Typography
          variant="h6"
          sx={{
            color: isMatrix ? matrixStyles.green : theme.palette.text.primary,
            fontWeight: 600,
            fontSize: 18,
            fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
            textShadow: isMatrix ? `0 0 12px ${matrixStyles.greenGlow}` : 'none',
          }}
        >
          {isMatrix ? t('chat.empty.matrix.title') : t('chat.empty.title')}
        </Typography>
        <Typography
          variant="body2"
          sx={{
            color: isMatrix ? matrixStyles.greenDim : theme.palette.text.secondary,
            maxWidth: 360,
            textAlign: 'center',
            lineHeight: 1.6,
            fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
          }}
        >
          {isMatrix ? t('chat.empty.matrix.desc') : t('chat.empty.desc')}
        </Typography>

        {/* 示例 Prompt */}
        {onSelectPrompt && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'center', mt: 1, maxWidth: 400 }}>
            {[
              '介绍一下你自己',
              '用 Python 写一个排序算法',
              '分析一下这段代码的性能',
              '帮我写一封邮件',
            ].map((prompt) => (
              <Chip
                key={prompt}
                label={prompt}
                size="small"
                variant="outlined"
                onClick={() => onSelectPrompt(prompt)}
                sx={{
                  cursor: 'pointer',
                  fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                  borderColor: isMatrix ? matrixStyles.border : undefined,
                  color: isMatrix ? matrixStyles.greenDim : undefined,
                  '&:hover': {
                    bgcolor: isMatrix ? 'rgba(0,230,118,0.08)' : undefined,
                  },
                }}
              />
            ))}
          </Box>
        )}
      </Box>
    );
  }

  return (
    <Box
      ref={parentRef}
      sx={{
        flex: 1,
        overflow: 'auto',
        overscrollBehavior: 'contain',
        px: { xs: 2, sm: 4, md: 6 },
        py: 3,
      }}
    >
      <Box
        sx={{
          width: '100%',
          position: 'relative',
        }}
        style={{
          height: `${virtualizer.getTotalSize()}px`,
        }}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const message = messages[virtualRow.index];
          const index = virtualRow.index;
          const isLastAssistant =
            isStreaming && index === messages.length - 1 && message.role === 'assistant';

          return (
            <div
              key={message.id}
              ref={virtualizer.measureElement}
              data-index={virtualRow.index}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                transform: `translateY(${virtualRow.start}px)`,
              }}
            >
              <MessageBubble
                message={message}
                isStreaming={isLastAssistant}
                modelName={modelName}
                onShowModelInfo={onShowModelInfo}
                onEdit={onEditMessage}
                onRetry={onRetryMessage}
                onDelete={onDeleteMessage}
              />
            </div>
          );
        })}
      </Box>
      <div ref={bottomRef} />
    </Box>
  );
}
