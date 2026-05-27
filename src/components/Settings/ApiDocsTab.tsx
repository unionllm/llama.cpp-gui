import { useState } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Divider,
  IconButton,
  Tooltip,
  Stack,
  Chip,
  Alert,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import { useI18n } from '../../i18n';
import { useServerStore } from '../../store/useServerStore';
import { monoFontStack } from '../../theme';

interface CodeBlockProps {
  code: string;
  language?: string;
}

function CodeBlock({ code, language }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const t = useI18n((s) => s.t);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Box
      sx={{
        position: 'relative',
        borderRadius: 1,
        bgcolor: 'background.default',
        border: '1px solid',
        borderColor: 'divider',
        overflow: 'hidden',
      }}
    >
      {language && (
        <Box
          sx={{
            px: 2,
            py: 0.5,
            bgcolor: 'action.hover',
            borderBottom: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Typography variant="caption" sx={{ color: 'text.secondary', fontFamily: monoFontStack }}>
            {language}
          </Typography>
          <Tooltip title={copied ? t('common.copied') : t('common.copy')}>
            <IconButton size="small" onClick={handleCopy}>
              {copied ? <CheckIcon fontSize="small" color="success" /> : <ContentCopyIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
        </Box>
      )}
      <Box
        component="pre"
        sx={{
          m: 0,
          p: 2,
          overflow: 'auto',
          fontFamily: monoFontStack,
          fontSize: '0.8rem',
          lineHeight: 1.6,
          whiteSpace: 'pre',
          color: 'text.primary',
        }}
      >
        {code}
      </Box>
      {!language && (
        <Tooltip title={copied ? t('common.copied') : t('common.copy')}>
          <IconButton
            size="small"
            onClick={handleCopy}
            sx={{ position: 'absolute', top: 8, right: 8 }}
          >
            {copied ? <CheckIcon fontSize="small" color="success" /> : <ContentCopyIcon fontSize="small" />}
          </IconButton>
        </Tooltip>
      )}
    </Box>
  );
}

export default function ApiDocsTab() {
  const t = useI18n((s) => s.t);
  const port = useServerStore((s) => s.config.port);

  const baseUrl = `http://localhost:${port}/v1`;

  const curlExample = `curl http://localhost:${port}/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -d '{"model":"local","messages":[{"role":"user","content":"你好"}],"stream":true}'`;

  const pythonExample = `from openai import OpenAI
client = OpenAI(base_url="http://localhost:${port}/v1", api_key="no-key")
response = client.chat.completions.create(
    model="local",
    messages=[{"role": "user", "content": "你好"}]
)
print(response.choices[0].message.content)`;

  const endpoints = [
    { method: 'POST', path: '/v1/chat/completions', desc: t('apiDocs.endpoint.chatCompletions') },
    { method: 'GET', path: '/v1/models', desc: t('apiDocs.endpoint.models') },
    { method: 'POST', path: '/v1/completions', desc: t('apiDocs.endpoint.completions') },
    { method: 'POST', path: '/v1/embeddings', desc: t('apiDocs.endpoint.embeddings') },
  ];

  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
          {t('apiDocs.title')}
        </Typography>
        <Divider sx={{ mb: 2 }} />

        <Stack spacing={3}>
          {/* 基础 URL */}
          <Box>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              {t('apiDocs.baseUrl')}
            </Typography>
            <CodeBlock code={baseUrl} />
          </Box>

          {/* 支持的端点 */}
          <Box>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              {t('apiDocs.endpoints')}
            </Typography>
            <Stack spacing={1}>
              {endpoints.map((ep) => (
                <Box
                  key={ep.path}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    p: 1.5,
                    borderRadius: 1,
                    bgcolor: 'action.hover',
                    border: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  <Chip
                    label={ep.method}
                    size="small"
                    color={ep.method === 'POST' ? 'primary' : 'default'}
                    sx={{ fontFamily: monoFontStack, fontSize: '0.75rem', minWidth: 52 }}
                  />
                  <Typography variant="body2" sx={{ fontFamily: monoFontStack, flex: 1 }}>
                    {ep.path}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {ep.desc}
                  </Typography>
                </Box>
              ))}
            </Stack>
          </Box>

          {/* cURL 示例 */}
          <Box>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              {t('apiDocs.curlExample')}
            </Typography>
            <CodeBlock code={curlExample} language="bash" />
          </Box>

          {/* Python 示例 */}
          <Box>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              {t('apiDocs.pythonExample')}
            </Typography>
            <Alert severity="info" sx={{ mb: 1 }}>
              {t('apiDocs.requiresOpenai')}
            </Alert>
            <CodeBlock code={pythonExample} language="python" />
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}
