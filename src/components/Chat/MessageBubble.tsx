import { useState, useCallback, useMemo, forwardRef } from 'react';
import { Box, Typography, IconButton, Tooltip, useTheme, keyframes, Dialog, DialogTitle, DialogContent, DialogActions, Button } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import EditIcon from '@mui/icons-material/Edit';
import ReplayIcon from '@mui/icons-material/Replay';
import DeleteIcon from '@mui/icons-material/Delete';
import PersonIcon from '@mui/icons-material/Person';
import SmartToyIcon from '@mui/icons-material/SmartToy';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import PreviewIcon from '@mui/icons-material/Preview';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// ── react-syntax-highlighter: Light build ──────────────────────────
// Only register commonly-used languages to reduce vendor-markdown chunk
// from ~737kB to ~200kB.
import { Light as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';

import python from 'react-syntax-highlighter/dist/esm/languages/prism/python';
import javascript from 'react-syntax-highlighter/dist/esm/languages/prism/javascript';
import typescript from 'react-syntax-highlighter/dist/esm/languages/prism/typescript';
import bash from 'react-syntax-highlighter/dist/esm/languages/prism/bash';
import json from 'react-syntax-highlighter/dist/esm/languages/prism/json';
import markup from 'react-syntax-highlighter/dist/esm/languages/prism/markup';
import css from 'react-syntax-highlighter/dist/esm/languages/prism/css';
import sql from 'react-syntax-highlighter/dist/esm/languages/prism/sql';
import rust from 'react-syntax-highlighter/dist/esm/languages/prism/rust';
import go from 'react-syntax-highlighter/dist/esm/languages/prism/go';
import java from 'react-syntax-highlighter/dist/esm/languages/prism/java';
import cpp from 'react-syntax-highlighter/dist/esm/languages/prism/cpp';
import csharp from 'react-syntax-highlighter/dist/esm/languages/prism/csharp';
import yaml from 'react-syntax-highlighter/dist/esm/languages/prism/yaml';
import markdownLang from 'react-syntax-highlighter/dist/esm/languages/prism/markdown';
import jsx from 'react-syntax-highlighter/dist/esm/languages/prism/jsx';
import tsx from 'react-syntax-highlighter/dist/esm/languages/prism/tsx';
import php from 'react-syntax-highlighter/dist/esm/languages/prism/php';
import ruby from 'react-syntax-highlighter/dist/esm/languages/prism/ruby';
import swift from 'react-syntax-highlighter/dist/esm/languages/prism/swift';
import kotlin from 'react-syntax-highlighter/dist/esm/languages/prism/kotlin';
import diff from 'react-syntax-highlighter/dist/esm/languages/prism/diff';

SyntaxHighlighter.registerLanguage('python', python);
SyntaxHighlighter.registerLanguage('py', python);
SyntaxHighlighter.registerLanguage('javascript', javascript);
SyntaxHighlighter.registerLanguage('js', javascript);
SyntaxHighlighter.registerLanguage('typescript', typescript);
SyntaxHighlighter.registerLanguage('ts', typescript);
SyntaxHighlighter.registerLanguage('bash', bash);
SyntaxHighlighter.registerLanguage('sh', bash);
SyntaxHighlighter.registerLanguage('shell', bash);
SyntaxHighlighter.registerLanguage('json', json);
SyntaxHighlighter.registerLanguage('markup', markup);
SyntaxHighlighter.registerLanguage('html', markup);
SyntaxHighlighter.registerLanguage('xml', markup);
SyntaxHighlighter.registerLanguage('css', css);
SyntaxHighlighter.registerLanguage('sql', sql);
SyntaxHighlighter.registerLanguage('rust', rust);
SyntaxHighlighter.registerLanguage('rs', rust);
SyntaxHighlighter.registerLanguage('go', go);
SyntaxHighlighter.registerLanguage('java', java);
SyntaxHighlighter.registerLanguage('cpp', cpp);
SyntaxHighlighter.registerLanguage('c', cpp);
SyntaxHighlighter.registerLanguage('csharp', csharp);
SyntaxHighlighter.registerLanguage('cs', csharp);
SyntaxHighlighter.registerLanguage('yaml', yaml);
SyntaxHighlighter.registerLanguage('yml', yaml);
SyntaxHighlighter.registerLanguage('markdown', markdownLang);
SyntaxHighlighter.registerLanguage('md', markdownLang);
SyntaxHighlighter.registerLanguage('jsx', jsx);
SyntaxHighlighter.registerLanguage('tsx', tsx);
SyntaxHighlighter.registerLanguage('php', php);
SyntaxHighlighter.registerLanguage('ruby', ruby);
SyntaxHighlighter.registerLanguage('rb', ruby);
SyntaxHighlighter.registerLanguage('swift', swift);
SyntaxHighlighter.registerLanguage('kotlin', kotlin);
SyntaxHighlighter.registerLanguage('diff', diff);
// ──────────────────────────────────────────────────────────────────
import type { Message } from '../../types/chat';
import { useAppStore } from '../../store/useAppStore';
import { monoFontStack, matrixStyles } from '../../theme';
import ThinkingBlock from './ThinkingBlock';

const pulseCursor = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0; }
`;

const messageIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

function canPreview(language: string, code: string): boolean {
  const lang = language.toLowerCase();
  return ['html', 'htm', 'svg'].includes(lang) || /<!doctype|<html|<body|<style|<script/i.test(code);
}

interface CodeBlockProps {
  language: string;
  children: string;
}

function CodeBlock({ language, children }: CodeBlockProps) {
  const theme = useTheme();
  const [copied, setCopied] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const isDark = theme.palette.mode === 'dark';
  const previewable = canPreview(language, children);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(children).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [children]);

  return (
    <>
    <Box sx={{ position: 'relative', my: 1, borderRadius: 2, overflow: 'hidden' }}>
      {/* 语言标签和操作按钮 */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          px: 1.5,
          py: 0.75,
          bgcolor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
          fontSize: 12,
          color: theme.palette.text.secondary,
        }}
      >
        <Typography variant="caption" sx={{ fontWeight: 500, fontSize: 12 }}>
          {language || 'text'}
        </Typography>
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          {previewable && (
            <Tooltip title="预览">
              <IconButton size="small" onClick={() => setPreviewOpen(true)} sx={{ p: 0.25 }}>
                <PreviewIcon sx={{ fontSize: 14, color: theme.palette.text.secondary }} />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title={copied ? '已复制' : '复制代码'}>
            <IconButton size="small" onClick={handleCopy} sx={{ p: 0.25 }}>
              {copied ? (
                <CheckIcon sx={{ fontSize: 14, color: 'success.main' }} />
              ) : (
                <ContentCopyIcon sx={{ fontSize: 14, color: theme.palette.text.secondary }} />
              )}
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
      <SyntaxHighlighter
        style={isDark ? oneDark : oneLight}
        language={language || 'text'}
        PreTag="div"
        customStyle={{
          margin: 0,
          fontSize: 13,
          padding: '12px 16px',
          background: isDark ? '#131313' : '#f5f5f5',
        }}
      >
        {children}
      </SyntaxHighlighter>

      {/* 代码预览 Dialog */}
      <Dialog open={previewOpen} onClose={() => setPreviewOpen(false)} maxWidth="lg" fullWidth>
        <DialogTitle sx={{ fontSize: 14 }}>{`预览: ${language}`}</DialogTitle>
        <DialogContent sx={{ p: 0, height: '60vh' }}>
          <iframe
            sandbox="allow-scripts allow-same-origin"
            srcDoc={children}
            style={{ width: '100%', height: '100%', border: 'none' }}
            title="code-preview"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewOpen(false)}>关闭</Button>
        </DialogActions>
      </Dialog>
    </Box>
    </>
  );
}

interface MessageBubbleProps {
  message: Message;
  isStreaming?: boolean;
  style?: React.CSSProperties;
  modelName?: string;
  onShowModelInfo?: () => void;
  onEdit?: (message: Message) => void;
  onRetry?: (message: Message) => void;
  onDelete?: (message: Message) => void;
}

const MessageBubbleComponent = forwardRef<HTMLDivElement, MessageBubbleProps>(({ message, isStreaming = false, style, modelName, onShowModelInfo, onEdit, onRetry, onDelete }, ref) => {
  const theme = useTheme();
  const isUser = message.role === 'user';
  const themeMode = useAppStore((s) => s.themeMode);
  const isMatrix = themeMode === 'matrix';
  const [hovered, setHovered] = useState(false);
  const [copied, setCopied] = useState(false);
  const showThinking = useAppStore((s) => s.showThinking);
  const expandThinking = useAppStore((s) => s.expandThinking);
  const showRawOutput = useAppStore((s) => s.showRawOutput);

  const markdownComponents = useMemo(
    () => ({
      code({
        className,
        children: codeChildren,
        ...props
      }: React.HTMLAttributes<HTMLElement> & { inline?: boolean }) {
        const match = /language-(\w+)/.exec(className || '');
        const codeString = String(codeChildren).replace(/\n$/, '');

        // 判断是否为内联代码（没有语言标记且不包含换行）
        const isInline = !match && !codeString.includes('\n');

        if (isInline) {
          return (
            <code
              style={{
                backgroundColor: isMatrix
                  ? 'rgba(0,230,118,0.08)'
                  : theme.palette.mode === 'dark'
                  ? 'rgba(255,255,255,0.1)'
                  : 'rgba(0,0,0,0.06)',
                padding: '2px 6px',
                borderRadius: 4,
                fontSize: 13,
                fontFamily: isMatrix ? matrixStyles.fontStack : monoFontStack,
                color: isMatrix ? matrixStyles.green : theme.palette.text.primary,
                border: isMatrix ? `1px solid ${matrixStyles.border}` : 'none',
              }}
              {...props}
            >
              {codeChildren}
            </code>
          );
        }

        return (
          <CodeBlock language={match ? match[1] : ''}>
            {codeString}
          </CodeBlock>
        );
      },
      p({ children: pChildren }: React.HTMLAttributes<HTMLParagraphElement>) {
        return (
          <Typography
            variant="body1"
            sx={{
              mb: 1,
              lineHeight: 1.7,
              fontSize: 14,
              color: theme.palette.text.primary,
              '&:last-child': { mb: 0 },
            }}
          >
            {pChildren}
          </Typography>
        );
      },
      // 忽略 themeMode，仅用于触发重渲染
      _themeMode: themeMode,
    }),
    [theme.palette.mode, themeMode]
  );

  const formattedTime = useMemo(() => {
    const date = new Date(message.timestamp);
    return date.toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [message.timestamp]);

  // Copy message content
  const handleCopy = useCallback(() => {
    const text = message.role === 'assistant'
      ? (message.thinking ? `> ${message.thinking}\n\n${message.content}` : message.content)
      : message.content;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [message]);

  const handleEdit = useCallback(() => {
    onEdit?.(message);
  }, [onEdit, message]);

  const handleRetry = useCallback(() => {
    onRetry?.(message);
  }, [onRetry, message]);

  const handleDelete = useCallback(() => {
    onDelete?.(message);
  }, [onDelete, message]);

  const showActions = hovered && !isStreaming;

  return (
    <Box
      ref={ref}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      sx={{
        display: 'flex',
        gap: 1.5,
        flexDirection: isUser ? 'row-reverse' : 'row',
        alignItems: 'flex-start',
        mb: 2.5,
        animation: `${messageIn} 200ms ease`,
        ...style,
      }}
    >
      {/* 头像 */}
      <Box
        sx={{
          width: 32,
          height: 32,
          borderRadius: isMatrix ? '4px' : '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          bgcolor: isUser
            ? isMatrix
              ? 'rgba(0,230,118,0.12)'
              : theme.palette.primary.main
            : isMatrix
            ? 'rgba(0,230,118,0.06)'
            : theme.palette.mode === 'dark'
            ? 'rgba(255,255,255,0.08)'
            : 'rgba(0,0,0,0.06)',
          color: isUser
            ? isMatrix
              ? matrixStyles.green
              : '#fff'
            : isMatrix
            ? matrixStyles.greenDim
            : theme.palette.text.secondary,
          border: isMatrix ? `1px solid ${isUser ? matrixStyles.greenDim : matrixStyles.border}` : 'none',
          boxShadow: isMatrix ? `0 0 8px ${matrixStyles.greenGlow}` : 'none',
        }}
      >
        {isUser ? <PersonIcon sx={{ fontSize: 18 }} /> : <SmartToyIcon sx={{ fontSize: 18 }} />}
      </Box>

      {/* 消息内容 */}
      <Box
        sx={{
          maxWidth: '80%',
          minWidth: 80,
        }}
      >
        {/* 模型标签（助手消息） */}
        {!isUser && modelName && (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              mb: 0.75,
              ml: 0.25,
            }}
          >
            <Typography
              variant="caption"
              onClick={onShowModelInfo}
              sx={{
                fontSize: 11,
                fontWeight: 600,
                color: isMatrix ? matrixStyles.greenDim : theme.palette.primary.main,
                cursor: 'pointer',
                '&:hover': {
                  textDecoration: 'underline',
                  opacity: 0.8,
                },
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
                fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
              }}
            >
              {modelName}
              <InfoOutlinedIcon sx={{ fontSize: 11, opacity: 0.6 }} />
            </Typography>
          </Box>
        )}

        {/* 思维内容（受 showThinking 设置控制） */}
        {!isUser && message.thinking && showThinking && (
          <ThinkingBlock content={message.thinking} isStreaming={isStreaming && !message.content} defaultExpanded={expandThinking} />
        )}

        {/* 消息气泡 */}
        <Box
          sx={{
            px: 2.25,
            py: 1.75,
            borderRadius: isUser
              ? isMatrix ? '2px 14px 2px 14px' : '14px 14px 2px 14px'
              : isMatrix ? '14px 2px 14px 2px' : '14px 14px 14px 2px',
            bgcolor: isUser
              ? isMatrix
                ? 'rgba(0,230,118,0.08)'
                : theme.palette.primary.main
              : isMatrix
              ? 'rgba(10,10,10,0.6)'
              : theme.palette.background.paper,
            color: isUser
              ? isMatrix
                ? matrixStyles.green
                : '#ffffff'
              : isMatrix
              ? matrixStyles.green
              : theme.palette.text.primary,
            wordBreak: 'break-word',
            boxShadow: isMatrix ? `0 0 12px ${matrixStyles.greenGlow}, inset 0 0 20px rgba(0,0,0,0.3)` : 'none',
            border: isMatrix ? `1px solid ${isUser ? matrixStyles.border : matrixStyles.border}` : 'none',
            fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
          }}
        >
          {isUser ? (
            <Typography variant="body1" sx={{ fontSize: 14, lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
              {message.content}
            </Typography>
          ) : showRawOutput ? (
            <Typography
              variant="body2"
              component="pre"
              sx={{
                fontSize: 12,
                fontFamily: 'monospace',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                lineHeight: 1.5,
                color: theme.palette.text.primary,
                m: 0,
              }}
            >
              {message.content || (isStreaming ? '正在生成...' : '')}
            </Typography>
          ) : (
            <Box sx={{
              '& img': { maxWidth: '100%', borderRadius: 1 },
              '& a': { color: theme.palette.primary.main },
              '& a:visited': { color: theme.palette.primary.dark },
            }}>
              {message.content ? (
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={markdownComponents}
                >
                  {message.content}
                </ReactMarkdown>
              ) : isStreaming ? (
                <Box
                  component="span"
                  sx={{
                    display: 'inline-block',
                    width: 8,
                    height: 16,
                    bgcolor: theme.palette.text.primary,
                    animation: `${pulseCursor} 1s step-end infinite`,
                    ml: 0.5,
                    verticalAlign: 'text-bottom',
                    borderRadius: 0.5,
                  }}
                />
              ) : null}
            </Box>
          )}
        </Box>

        {/* 附件预览 */}
        {message.attachments && message.attachments.length > 0 && (
          <Box sx={{ mt: 1, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {message.attachments.map((att) => (
              <Box key={att.id}>
                {att.type === 'image' && att.base64 ? (
                  <Box
                    component="img"
                    src={att.base64}
                    alt={att.name}
                    sx={{
                      maxWidth: 200,
                      maxHeight: 150,
                      borderRadius: 1.5,
                      border: `1px solid ${theme.palette.divider}`,
                    }}
                  />
                ) : (
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 0.5,
                      px: 1,
                      py: 0.5,
                      borderRadius: 1,
                      border: `1px solid ${isMatrix ? matrixStyles.border : theme.palette.divider}`,
                      bgcolor: isMatrix ? 'rgba(0,230,118,0.04)' : theme.palette.background.paper,
                      color: isMatrix ? matrixStyles.green : 'inherit',
                      fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
                    }}
                  >
                    <InsertDriveFileIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                    <Typography variant="caption" noWrap sx={{ maxWidth: 120 }}>
                      {att.name}
                    </Typography>
                  </Box>
                )}
              </Box>
            ))}
          </Box>
        )}

        {/* 时间戳 */}
        <Typography
          variant="caption"
          sx={{
            display: 'block',
            mt: 0.5,
            color: isMatrix ? matrixStyles.greenDim : theme.palette.text.disabled,
            textAlign: isUser ? 'right' : 'left',
            fontSize: 11,
            fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
            letterSpacing: isMatrix ? '0.05em' : 'inherit',
          }}
        >
          {isMatrix ? `// ${formattedTime}` : formattedTime}
        </Typography>

        {/* Token 统计（助手消息，仅在流式结束后显示） */}
        {!isUser && !isStreaming && message.content && (
          <Typography
            variant="caption"
            sx={{
              display: 'block',
              mt: 0.25,
              color: isMatrix ? matrixStyles.greenDim : theme.palette.text.disabled,
              fontSize: 10,
              fontFamily: isMatrix ? matrixStyles.fontStack : 'inherit',
              opacity: 0.7,
            }}
          >
            {(() => {
              const charCount = message.content.length;
              const estimatedTokens = Math.max(1, Math.round(charCount / 4));
              const elapsed = Math.max(1, Date.now() - message.timestamp);
              const speed = ((estimatedTokens / (elapsed / 1000))).toFixed(1);
              const seconds = (elapsed / 1000).toFixed(1);
              return `${estimatedTokens} tokens · ${seconds}s · ${speed} t/s`;
            })()}
          </Typography>
        )}

        {/* 消息操作按钮（hover 显示） */}
        {showActions && (
          <Box
            sx={{
              display: 'flex',
              gap: 0.25,
              justifyContent: isUser ? 'flex-end' : 'flex-start',
              mt: 0.5,
              opacity: 0.6,
              '&:hover': { opacity: 1 },
            }}
          >
            <Tooltip title="复制">
              <IconButton size="small" onClick={handleCopy} sx={{ p: 0.5 }}>
                {copied ? <CheckIcon sx={{ fontSize: 14, color: 'success.main' }} /> : <ContentCopyIcon sx={{ fontSize: 14 }} />}
              </IconButton>
            </Tooltip>
            {isUser && (
              <Tooltip title="编辑">
                <IconButton size="small" onClick={handleEdit} sx={{ p: 0.5 }}>
                  <EditIcon sx={{ fontSize: 14 }} />
                </IconButton>
              </Tooltip>
            )}
            {!isUser && (
              <Tooltip title="重新生成">
                <IconButton size="small" onClick={handleRetry} sx={{ p: 0.5 }}>
                  <ReplayIcon sx={{ fontSize: 14 }} />
                </IconButton>
              </Tooltip>
            )}
            <Tooltip title="删除">
              <IconButton size="small" onClick={handleDelete} sx={{ p: 0.5 }}>
                <DeleteIcon sx={{ fontSize: 14 }} />
              </IconButton>
            </Tooltip>
          </Box>
        )}
      </Box>
    </Box>
  );
});

export default MessageBubbleComponent;
