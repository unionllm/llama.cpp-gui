import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Box,
  Typography,
  Paper,
  Divider,
  Collapse,
  IconButton,
  Tooltip,
  Alert,
  Snackbar,
  useTheme,
  Stack,
  Fade,
  CircularProgress,
} from '@mui/material';
import SettingsIcon from '@mui/icons-material/Settings';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import VolumeOffIcon from '@mui/icons-material/VolumeOff';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import SmartToyIcon from '@mui/icons-material/SmartToy';

import RecordButton from './RecordButton';
import VoiceSettings from './VoiceSettings';
import {
  VoiceConfig,
  VoiceDepsStatus,
  defaultVoiceConfig,
  createAudioRecorder,
  startRecording as ipcStartRecording,
  stopRecording as ipcStopRecording,
  speakText,
  stopSpeaking,
  checkVoiceDependencies,
  AudioRecorder,
} from '../../services/voice';
import { useI18n } from '../../i18n';

type RecordMode = 'push_to_talk' | 'always_listen';

interface ConversationEntry {
  id: string;
  user: string;
  assistant?: string;
  timestamp: number;
}

export default function VoicePage() {
  const t = useI18n((s) => s.t);
  const theme = useTheme();

  // ── 状态 ──
  const [config, setConfig] = useState<VoiceConfig>(defaultVoiceConfig);
  const [deps, setDeps] = useState<VoiceDepsStatus | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [conversation, setConversation] = useState<ConversationEntry[]>([]);
  const [snackbar, setSnackbar] = useState<{ open: boolean; msg: string; severity: 'error' | 'info' | 'success' }>({
    open: false,
    msg: '',
    severity: 'info',
  });

  const recorderRef = useRef<AudioRecorder | null>(null);
  const conversationEndRef = useRef<HTMLDivElement>(null);

  // 滚动到底部
  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation]);

  // ── 检查依赖 ──
  const handleCheckDeps = useCallback(async () => {
    try {
      const result = await checkVoiceDependencies();
      setDeps(result);
    } catch (e) {
      showSnackbar(t('voiceSettings.checkDepsFailed') + String(e), 'error');
    }
  }, [t]);

  // ── 开始录音 ──
  const handleRecordStart = useCallback(async () => {
    if (isProcessing) return;
    try {
      recorderRef.current = createAudioRecorder();
      await recorderRef.current.start();
      await ipcStartRecording();
    } catch (e) {
      showSnackbar(t('voice.cannotRecord') + String(e), 'error');
    }
  }, [isProcessing, t]);

  // ── 停止录音并转写 ──
  const handleRecordStop = useCallback(async () => {
    if (!recorderRef.current) return;
    setIsProcessing(true);

    try {
      // 获取录音数据
      const audioBase64 = await recorderRef.current.stop();
      recorderRef.current = null;

      // 调用 Whisper 转写
      const transcribed = await ipcStopRecording(
        audioBase64,
        config.whisper_model,
        config.language,
      );

      if (!transcribed.trim()) {
        showSnackbar(t('voice.noSpeechDetected'), 'info');
        setIsProcessing(false);
        return;
      }

      // 添加到对话记录
      const entryId = `${Date.now()}`;
      setConversation((prev) => [
        ...prev,
        { id: entryId, user: transcribed, timestamp: Date.now() },
      ]);

      // TODO: 调用 AI 模型接口（此处模拟 echo）
      const aiResponse = await fetchAIResponse(transcribed);

      setConversation((prev) =>
        prev.map((e) => (e.id === entryId ? { ...e, assistant: aiResponse } : e)),
      );

      // TTS 播放 AI 回复
      if (config.tts_enabled && aiResponse) {
        setIsSpeaking(true);
        try {
          await speakText(aiResponse, config);
        } finally {
          setIsSpeaking(false);
        }
      }
    } catch (e) {
      showSnackbar(t('voice.processingFailed') + e, 'error');
    } finally {
      setIsProcessing(false);
    }
  }, [config, t]);

  // ── 停止 TTS ──
  const handleStopSpeaking = useCallback(async () => {
    try {
      await stopSpeaking();
      setIsSpeaking(false);
    } catch (e) {
      console.error(t('voice.stopSpeakingFailed') + String(e));
    }
  }, [t]);

  // ── 复制文本 ──
  const handleCopy = useCallback((text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    showSnackbar(t('voice.copied'), 'success');
  }, [t]);

  const showSnackbar = (msg: string, severity: 'error' | 'info' | 'success') => {
    setSnackbar({ open: true, msg, severity });
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        bgcolor: theme.palette.background.default,
      }}
    >
      {/* 顶部工具栏 */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 3,
          py: 1.5,
          borderBottom: `1px solid ${theme.palette.divider}`,
          bgcolor: theme.palette.background.paper,
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 700 }}>
          {t('voice.title')}
        </Typography>

        <Stack direction="row" spacing={1}>
          {isSpeaking && (
            <Tooltip title={t('voice.stopSpeaking')}>
              <IconButton size="small" onClick={handleStopSpeaking} color="primary">
                <VolumeOffIcon />
              </IconButton>
            </Tooltip>
          )}
          {!isSpeaking && conversation.length > 0 && (
            <Tooltip title={t('voice.ttsReady')}>
              <IconButton size="small" disabled>
                <VolumeUpIcon />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title={t('voice.settings')}>
            <IconButton
              size="small"
              onClick={() => setShowSettings((v) => !v)}
              color={showSettings ? 'primary' : 'default'}
            >
              <SettingsIcon />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>

      {/* 设置面板 */}
      <Collapse in={showSettings}>
        <Paper
          elevation={0}
          sx={{
            m: 2,
            p: 2.5,
            border: `1px solid ${theme.palette.divider}`,
            borderRadius: 2,
            maxHeight: 480,
            overflowY: 'auto',
          }}
        >
          <VoiceSettings
            config={config}
            deps={deps}
            onChange={setConfig}
            onCheckDeps={handleCheckDeps}
          />
        </Paper>
      </Collapse>

      {/* 对话历史 */}
      <Box
        sx={{
          flex: 1,
          overflowY: 'auto',
          px: 3,
          py: 2,
        }}
      >
        {conversation.length === 0 ? (
          <Fade in>
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                gap: 2,
                color: theme.palette.text.disabled,
              }}
            >
              <SmartToyIcon sx={{ fontSize: 64, opacity: 0.3 }} />
              <Typography variant="body1" sx={{ textAlign: 'center' }}>
                {t('voice.placeholderTitle')}
              </Typography>
              <Typography variant="caption" sx={{ textAlign: 'center', maxWidth: 320 }}>
                {t('voice.placeholderDesc')}
              </Typography>
            </Box>
          </Fade>
        ) : (
          conversation.map((entry) => (
            <Box key={entry.id} sx={{ mb: 2.5 }}>
              {/* 用户语音输入 */}
              <ConversationBubble
                role="user"
                text={entry.user}
                onCopy={handleCopy}
              />
              {/* AI 回复 */}
              {entry.assistant !== undefined ? (
                <ConversationBubble
                  role="assistant"
                  text={entry.assistant}
                  onCopy={handleCopy}
                />
              ) : (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1, ml: 2 }}>
                  <CircularProgress size={14} />
                  <Typography variant="caption" color="text.secondary">
                    {t('voice.thinking')}
                  </Typography>
                </Box>
              )}
            </Box>
          ))
        )}
        <div ref={conversationEndRef} />
      </Box>

      <Divider />

      {/* 录音控制区 */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          py: 4,
          gap: 1,
          bgcolor: theme.palette.background.paper,
        }}
      >
        {isSpeaking && (
          <Fade in>
            <Typography variant="caption" color="primary" sx={{ mb: 1 }}>
              {t('voice.speaking')}
            </Typography>
          </Fade>
        )}
        <RecordButton
          mode={config.mode as RecordMode}
          disabled={isSpeaking}
          loading={isProcessing}
          onStart={handleRecordStart}
          onStop={handleRecordStop}
        />
      </Box>

      {/* Snackbar 提示 */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.msg}
        </Alert>
      </Snackbar>
    </Box>
  );
}

// ── 对话气泡子组件 ──
interface BubbleProps {
  role: 'user' | 'assistant';
  text: string;
  onCopy: (t: string) => void;
}

function ConversationBubble({ role, text, onCopy }: BubbleProps) {
  const theme = useTheme();
  const t = useI18n((s) => s.t);
  const isUser = role === 'user';

  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'flex-start',
        mt: 1,
      }}
    >
      <Box
        sx={{
          maxWidth: '78%',
          position: 'relative',
          '&:hover .copy-btn': { opacity: 1 },
        }}
      >
        <Paper
          elevation={0}
          sx={{
            px: 2,
            py: 1.2,
            borderRadius: isUser ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
            bgcolor: isUser
              ? theme.palette.primary.main
              : theme.palette.mode === 'dark'
              ? theme.palette.grey[800]
              : theme.palette.grey[100],
            color: isUser ? '#fff' : theme.palette.text.primary,
          }}
        >
          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
            {text}
          </Typography>
        </Paper>

        {/* 复制按钮 */}
        <Tooltip title={t('voice.copy')}>
          <IconButton
            className="copy-btn"
            size="small"
            onClick={() => onCopy(text)}
            sx={{
              position: 'absolute',
              top: -8,
              right: isUser ? undefined : -8,
              left: isUser ? -8 : undefined,
              opacity: 0,
              transition: 'opacity 0.15s',
              bgcolor: theme.palette.background.paper,
              border: `1px solid ${theme.palette.divider}`,
              width: 24,
              height: 24,
              '&:hover': { bgcolor: theme.palette.action.hover },
            }}
          >
            <ContentCopyIcon sx={{ fontSize: 13 }} />
          </IconButton>
        </Tooltip>

        <Typography
          variant="caption"
          sx={{
            display: 'block',
            textAlign: isUser ? 'right' : 'left',
            mt: 0.3,
            color: theme.palette.text.disabled,
            fontSize: '0.68rem',
          }}
        >
          {isUser ? t('voice.me') : t('voice.aiAssistant')}
        </Typography>
      </Box>
    </Box>
  );
}

// ── 临时 AI 响应（占位，实际应调用聊天服务）──
async function fetchAIResponse(userText: string): Promise<string> {
  // TODO: 集成到实际的 AI 聊天接口
  // 这里返回 echo 用于演示
  await new Promise((r) => setTimeout(r, 800));
  return `（AI 回复）${userText}`;
}
