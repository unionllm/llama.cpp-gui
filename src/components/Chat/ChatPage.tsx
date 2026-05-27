import { useState, useCallback, useMemo, useEffect } from 'react';
import { Box, IconButton, Tooltip, Typography, useTheme, Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Button } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import SettingsIcon from '@mui/icons-material/Settings';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import { useChatStore } from '../../store/useChatStore';
import { useServerStore } from '../../store/useServerStore';
import { useAppStore } from '../../store/useAppStore';
import { sendMessage } from '../../services/chat';
import type { Message, Attachment } from '../../types/chat';
import { useI18n } from '../../i18n';
import { matrixStyles } from '../../theme';
import ConversationList from './ConversationList';
import MessageList from './MessageList';
import ChatInput from './ChatInput';
import ChatSettingsPanel from './ChatSettings';
import ModelInfoDialog from './ModelInfoDialog';

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export default function ChatPage() {
  const theme = useTheme();
  const t = useI18n((s) => s.t);
  const themeMode = useAppStore((s) => s.themeMode);
  const isMatrix = themeMode === 'matrix';

  // ChatStore
  const conversations = useChatStore((s) => s.conversations);
  const currentConversationId = useChatStore((s) => s.currentConversationId);
  const chatSettings = useChatStore((s) => s.chatSettings);
  const isStreaming = useChatStore((s) => s.isStreaming);
  const abortController = useChatStore((s) => s.abortController);
  const createConversation = useChatStore((s) => s.createConversation);
  const addMessage = useChatStore((s) => s.addMessage);
  const updateMessage = useChatStore((s) => s.updateMessage);
  const deleteMessage = useChatStore((s) => s.deleteMessage);
  const setIsStreaming = useChatStore((s) => s.setIsStreaming);
  const setAbortController = useChatStore((s) => s.setAbortController);
  const clearMessages = useChatStore((s) => s.clearMessages);

  // ServerStore
  const running = useServerStore((s) => s.status.running);
  const modelName = useServerStore((s) => s.status.modelName);
  const updateTokenStats = useServerStore((s) => s.updateTokenStats);
  const addRequestTokens = useServerStore((s) => s.addRequestTokens);
  const addCurrentCompletionTokens = useServerStore((s) => s.addCurrentCompletionTokens);
  const setCurrentRequestTokens = useServerStore((s) => s.setCurrentRequestTokens);
  const resetCurrentRequestTokens = useServerStore((s) => s.resetCurrentRequestTokens);
  const resetTokenTiming = useServerStore((s) => s.resetTokenTiming);

  // UI state
  const [conversationListOpen, setConversationListOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [pendingEditContent, setPendingEditContent] = useState<string | null>(null);
  const [modelInfoOpen, setModelInfoOpen] = useState(false);

  // 当前对话
  const currentConversation = useMemo(
    () => conversations.find((c) => c.id === currentConversationId) || null,
    [conversations, currentConversationId]
  );

  const currentMessages = useMemo(
    () => currentConversation?.messages || [],
    [currentConversation]
  );

  // 确保有对话选中
  useEffect(() => {
    if (!currentConversationId && conversations.length > 0) {
      useChatStore.getState().switchConversation(conversations[0].id);
    }
  }, [currentConversationId, conversations]);

  // 发送消息
  const handleSend = useCallback(
    async (content: string, attachments?: Attachment[]) => {
      let convId = currentConversationId;

      // 如果没有当前对话，创建新的
      if (!convId) {
        convId = createConversation();
      }

      // 添加用户消息
      const userMessage: Message = {
        id: generateId(),
        role: 'user',
        content,
        timestamp: Date.now(),
        attachments,
      };
      addMessage(convId, userMessage);

      // 准备助手消息占位
      const assistantMessage: Message = {
        id: generateId(),
        role: 'assistant',
        content: '',
        thinking: '',
        timestamp: Date.now(),
      };
      addMessage(convId, assistantMessage);

      // 开始流式请求
      const controller = new AbortController();
      setAbortController(controller);
      setIsStreaming(true);
      resetCurrentRequestTokens();
      resetTokenTiming();

      // 获取最新消息列表（包含刚添加的）
      const updatedConv = useChatStore.getState().conversations.find((c) => c.id === convId);
      const messagesForApi = updatedConv?.messages.filter((m) => m.id !== assistantMessage.id) || [];

      // Accumulate streaming content in a local mutable variable (all onChunk calls happen
      // while sendMessage is awaited, so this is safe and avoids snapshot race conditions)
      let accumulatedContent = '';

      await sendMessage({
        messages: messagesForApi,
        settings: chatSettings,
        onChunk: (text) => {
          accumulatedContent += text;
          updateMessage(convId!, assistantMessage.id, { content: accumulatedContent });
        },
        onThinking: (text) => {
          updateMessage(convId!, assistantMessage.id, { thinking: text });
        },
        onDone: () => {
          setIsStreaming(false);
          setAbortController(null);
          useChatStore.getState().persistConversations();
        },
        onError: (error) => {
          const conv = useChatStore.getState().conversations.find((c) => c.id === convId);
          const msg = conv?.messages.find((m) => m.id === assistantMessage.id);
          if (msg && !msg.content) {
            updateMessage(convId!, assistantMessage.id, { content: `${t('chat.errorPrefix')}: ${error}` });
          }
          setIsStreaming(false);
          setAbortController(null);
        },
        onTokenCount: (tokens) => {
          updateTokenStats(tokens);
          addCurrentCompletionTokens(tokens);
        },
        onUsage: (promptTokens, completionTokens, estimatedCompletionTokens) => {
          addRequestTokens(promptTokens, completionTokens, estimatedCompletionTokens);
          setCurrentRequestTokens(promptTokens, completionTokens);
        },
        signal: controller.signal,
        timeoutMs: chatSettings.timeoutMs,
      });
    },
    [currentConversationId, createConversation, addMessage, updateMessage, chatSettings, setIsStreaming, setAbortController, updateTokenStats, addRequestTokens, addCurrentCompletionTokens, setCurrentRequestTokens, resetCurrentRequestTokens, resetTokenTiming]
  );

  // 停止生成
  const handleStop = useCallback(() => {
    if (abortController) {
      abortController.abort();
    }
    setIsStreaming(false);
    setAbortController(null);
  }, [abortController, setIsStreaming, setAbortController]);

  // 清空对话
  const handleClear = useCallback(() => {
    if (currentConversationId) {
      setConfirmClearOpen(true);
    }
  }, [currentConversationId]);

  const handleClearConfirm = useCallback(() => {
    if (currentConversationId) {
      clearMessages(currentConversationId);
    }
    setConfirmClearOpen(false);
  }, [currentConversationId, clearMessages]);

  // 编辑消息：回填内容到输入框
  const handleEditMessage = useCallback((message: Message) => {
    if (message.role === 'user') {
      setPendingEditContent(message.content);
      // Remove the original message so user can resend
      if (currentConversationId) {
        deleteMessage(currentConversationId, message.id);
      }
    }
  }, [currentConversationId, deleteMessage]);

  // 重试：删除助手消息和触发重发的用户消息，然后回填内容
  const handleRetryMessage = useCallback((message: Message) => {
    if (!currentConversationId || message.role !== 'assistant') return;
    // Find the preceding user message
    const conv = conversations.find((c) => c.id === currentConversationId);
    if (!conv) return;
    const msgIndex = conv.messages.findIndex((m) => m.id === message.id);
    if (msgIndex < 0) return;
    // Remove this assistant message and preceding user message
    const userMsg = msgIndex > 0 ? conv.messages[msgIndex - 1] : null;
    deleteMessage(currentConversationId, message.id);
    if (userMsg && userMsg.role === 'user') {
      setPendingEditContent(userMsg.content);
      deleteMessage(currentConversationId, userMsg.id);
    }
  }, [currentConversationId, conversations, deleteMessage]);

  // 删除消息
  const handleDeleteMessage = useCallback((message: Message) => {
    if (currentConversationId) {
      deleteMessage(currentConversationId, message.id);
    }
  }, [currentConversationId, deleteMessage]);

  // 选择示例 Prompt
  const handleSelectPrompt = useCallback((prompt: string) => {
    setPendingEditContent(prompt);
  }, []);

  return (
    <Box
      sx={{
        display: 'flex',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      {/* 左侧：会话列表 */}
      <ConversationList open={conversationListOpen} />

      {/* 右侧：消息区 + 输入区 */}
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          bgcolor: isMatrix
            ? matrixStyles.bg
            : theme.palette.mode === 'dark'
            ? 'rgba(0,0,0,0.15)'
            : 'rgba(0,0,0,0.01)',
        }}
      >
        {/* 顶部工具栏 */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            px: 2,
            py: 0.75,
            borderBottom: `1px solid ${isMatrix ? matrixStyles.border : theme.palette.divider}`,
            bgcolor: isMatrix ? matrixStyles.surface : theme.palette.background.paper,
            minHeight: 44,
            boxShadow: isMatrix ? `0 0 10px ${matrixStyles.greenGlow}` : 'none',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Tooltip title={conversationListOpen ? t('chat.hideConvList') : t('chat.showConvList')}>
              <IconButton size="small" onClick={() => setConversationListOpen(!conversationListOpen)}>
                <MenuIcon sx={{ fontSize: 20 }} />
              </IconButton>
            </Tooltip>
            <Typography
              variant="body2"
              sx={{
                fontWeight: 500,
                color: isMatrix ? matrixStyles.green : 'inherit',
                fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
              }}
              noWrap
            >
              {currentConversation?.title || t('chat.noConvTitle')}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {currentConversationId && currentMessages.length > 0 && (
              <Tooltip title={t('chat.clearConv')}>
                <IconButton size="small" onClick={handleClear}>
                  <DeleteSweepIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </Tooltip>
            )}
            <Tooltip title={t('chat.settings')}>
              <IconButton size="small" onClick={() => setSettingsOpen(true)}>
                <SettingsIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        {/* 消息列表 */}
        <MessageList
          messages={currentMessages}
          isStreaming={isStreaming}
          modelName={modelName}
          onShowModelInfo={() => setModelInfoOpen(true)}
          onEditMessage={handleEditMessage}
          onRetryMessage={handleRetryMessage}
          onDeleteMessage={handleDeleteMessage}
          onSelectPrompt={handleSelectPrompt}
        />

        {/* 流式响应时的助手消息不在列表中单独显示 */}

        {/* 输入区 */}
        <ChatInput
          onSend={handleSend}
          onStop={handleStop}
          isStreaming={isStreaming}
          disabled={!running}
          initialContent={pendingEditContent}
          onInitialContentConsumed={() => setPendingEditContent(null)}
        />

        {/* 服务器未启动提示 */}
        {!running && (
          <Typography
            variant="caption"
            sx={{
              textAlign: 'center',
              py: 0.5,
              color: isMatrix ? matrixStyles.green : 'warning.main',
              bgcolor: isMatrix
                ? 'rgba(0,230,118,0.06)'
                : theme.palette.mode === 'dark'
                ? 'rgba(255,183,77,0.08)'
                : 'rgba(255,183,77,0.1)',
              fontSize: 11,
              fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
              borderTop: isMatrix ? `1px solid ${matrixStyles.border}` : 'none',
            }}
          >
            {isMatrix ? `> [WARN] ${t('chat.serverNotRunning')}` : t('chat.serverNotRunning')}
          </Typography>
        )}
      </Box>

      {/* 设置面板 */}
      <ChatSettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      {/* 清空对话确认对话框 */}
      <Dialog open={confirmClearOpen} onClose={() => setConfirmClearOpen(false)}>
        <DialogTitle>{t('chat.clearConfirmTitle')}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {t('chat.clearConfirmDesc')}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmClearOpen(false)}>{t('common.cancel')}</Button>
          <Button onClick={handleClearConfirm} color="error" variant="contained">
            {t('common.confirm')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* 模型信息弹窗 */}
      <ModelInfoDialog open={modelInfoOpen} onClose={() => setModelInfoOpen(false)} />
    </Box>
  );
}
