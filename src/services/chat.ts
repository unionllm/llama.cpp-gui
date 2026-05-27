import type { Message, ChatSettings } from '../types/chat';
import { useServerStore } from '../store/useServerStore';
import { useI18n } from '../i18n';

/** Get an i18n error message with optional template substitution */
function tError(key: string, vars?: Record<string, string>): string {
  let msg = useI18n.getState().t(key);
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      msg = msg.replace(`{${k}}`, v);
    }
  }
  return msg;
}

/**
 * Retry a fetch with exponential backoff (only for network errors, not 4xx/5xx).
 * Max 3 retries: 1s → 2s → 4s. Aborts immediately if signal is triggered.
 */
async function fetchWithRetry(
  url: string,
  options: RequestInit & { signal?: AbortSignal },
  retries = 3,
  baseDelay = 1000,
): Promise<Response> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, options);
      // Only retry on network errors (server errors are handled upstream)
      return response;
    } catch (err) {
      // If aborted, don't retry
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      // On last attempt, throw
      if (attempt === retries) throw err;
      // Wait with exponential backoff
      const delay = baseDelay * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw new Error('Unreachable');
}

interface SendMessageOptions {
  messages: Message[];
  settings: ChatSettings;
  onChunk: (text: string) => void;
  onThinking: (text: string) => void;
  onDone: () => void;
  onError: (error: string) => void;
  onTokenCount?: (tokens: number) => void;
  onUsage?: (promptTokens: number, completionTokens: number, estimatedCompletionTokens: number) => void;
  signal?: AbortSignal;
  timeoutMs?: number; // 可选超时时间，默认 120s
}

/** 思维标签开始和结束标记 */
const THINK_START_TAG = '<think>';
const THINK_END_TAG = '</think>';

export async function sendMessage({
  messages,
  settings,
  onChunk,
  onThinking,
  onDone,
  onError,
  onTokenCount,
  onUsage,
  signal,
  timeoutMs = 120000, // 默认 120 秒
}: SendMessageOptions): Promise<void> {
  const { config, status } = useServerStore.getState();

  // 服务器运行状态检查
  if (!status.running) {
    onError(tError('chat.error.serverNotRunning'));
    return;
  }

  // 构造请求 URL：0.0.0.0 绑定地址需替换为 127.0.0.1 才能从浏览器访问
  const host = config.host === '0.0.0.0' ? '127.0.0.1' : config.host;
  const url = `http://${host}:${config.port}/v1/chat/completions`;

  // 构建消息列表 - 支持 multimodal 内容
  const apiMessages: Array<{
    role: string;
    content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>;
  }> = [];

  if (settings.systemPrompt.trim()) {
    apiMessages.push({ role: 'system', content: settings.systemPrompt });
  }

  for (const msg of messages) {
    if (msg.role === 'system') continue;

    // Check if message has image attachments
    const imageAttachments = (msg.attachments || []).filter((a) => a.type === 'image' && a.base64);
    if (imageAttachments.length > 0) {
      // Build multimodal content array: text + images
      const contentParts: Array<{ type: string; text?: string; image_url?: { url: string } }> = [];
      if (msg.content.trim()) {
        contentParts.push({ type: 'text', text: msg.content });
      }
      for (const img of imageAttachments) {
        contentParts.push({
          type: 'image_url',
          image_url: { url: img.base64! },
        });
      }
      apiMessages.push({ role: msg.role, content: contentParts });
    } else {
      apiMessages.push({ role: msg.role, content: msg.content });
    }
  }

  // 超时控制：使用配置的超时时间（默认 120 秒）
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  // 如有外部 signal，转发其 abort 到我们的 controller
  if (signal) {
    signal.addEventListener('abort', () => controller.abort());
  }

  try {
    const response = await fetchWithRetry(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: status.modelName || 'default',
        messages: apiMessages,
        stream: true,
        stream_options: { include_usage: true },
        temperature: settings.temperature,
        top_p: settings.topP,
        top_k: settings.topK,
        max_tokens: settings.maxTokens,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      onError(tError('chat.error.httpError', { status: String(response.status) }));
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      onError(tError('chat.error.streamFailed'));
      return;
    }

    const decoder = new TextDecoder();
    let buffer = '';
    let jsonAccumulator = ''; // 累积跨行 JSON
    let isInThinkingBlock = false;
    let thinkingContent = '';
    let estimatedCompletionTokens = 0;
    let requestUsage: { prompt_tokens: number; completion_tokens: number } | null = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // 按行处理 SSE 数据
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith(':')) continue;

        if (trimmed === 'data: [DONE]') {
          if (isInThinkingBlock && thinkingContent) {
            onThinking(thinkingContent);
            thinkingContent = '';
            isInThinkingBlock = false;
          }
          // 在 [DONE] 之前报告 usage 数据，确保 token 统计被更新
          if (requestUsage && onUsage) {
            onUsage(requestUsage.prompt_tokens, requestUsage.completion_tokens, estimatedCompletionTokens);
          }
          onDone();
          return;
        }

        if (trimmed.startsWith('data: ')) {
          const jsonStr = trimmed.slice(6);

          // 尝试解析 JSON（支持跨行累加，应对罕见表征中内嵌 \n 的情况）
          let parsed: any = null;
          try {
            parsed = JSON.parse(jsonStr);
            jsonAccumulator = '';
          } catch {
            // 单行解析失败，尝试加上累积内容再解析
            jsonAccumulator += jsonStr;
            try {
              parsed = JSON.parse(jsonAccumulator);
              jsonAccumulator = '';
            } catch {
              // 仍失败，保留到下一行继续累积
              continue;
            }
          }

          // 检查是否有 usage 数据（通常在流式最后 chunk 中出现，可能无 delta）
          if (parsed.usage && typeof parsed.usage.prompt_tokens === 'number') {
            requestUsage = {
              prompt_tokens: parsed.usage.prompt_tokens,
              completion_tokens: parsed.usage.completion_tokens ?? estimatedCompletionTokens,
            };
          }

          const delta = parsed.choices?.[0]?.delta;
          if (!delta) continue;

          const content = delta.content || '';
          if (!content) continue;

          // Token 计数（以字符估算，1 个 token ≈ 4 字符）
          if (onTokenCount) {
            // 粗略估算：每4个字符约1个token，最少1
            const tokenEstimate = Math.max(1, Math.round(content.length / 4));
            estimatedCompletionTokens += tokenEstimate;
            onTokenCount(tokenEstimate);
          }

          // 处理思维标签
          let remaining = content;

          while (remaining.length > 0) {
            if (!isInThinkingBlock) {
              const startIdx = remaining.indexOf(THINK_START_TAG);
              if (startIdx !== -1) {
                // 输出标签前的普通内容
                if (startIdx > 0) {
                  onChunk(remaining.slice(0, startIdx));
                }
                isInThinkingBlock = true;
                remaining = remaining.slice(startIdx + THINK_START_TAG.length);
              } else {
                // 检查是否有部分标签匹配在末尾
                const partialMatch = findPartialTag(remaining, THINK_START_TAG);
                if (partialMatch.found) {
                  if (partialMatch.prefix) {
                    onChunk(partialMatch.prefix);
                  }
                  remaining = partialMatch.suffix;
                } else {
                  onChunk(remaining);
                  remaining = '';
                }
              }
            } else {
              const endIdx = remaining.indexOf(THINK_END_TAG);
              if (endIdx !== -1) {
                thinkingContent += remaining.slice(0, endIdx);
                onThinking(thinkingContent);
                thinkingContent = '';
                isInThinkingBlock = false;
                remaining = remaining.slice(endIdx + THINK_END_TAG.length);
              } else {
                // 检查是否有部分结束标签匹配在末尾
                const partialMatch = findPartialTag(remaining, THINK_END_TAG);
                if (partialMatch.found) {
                  thinkingContent += partialMatch.prefix || '';
                  onThinking(thinkingContent);
                  remaining = partialMatch.suffix;
                } else {
                  thinkingContent += remaining;
                  onThinking(thinkingContent);
                  remaining = '';
                }
              }
            }
          }
        }
      }
    }

    // 流结束：报告 usage 数据修正 token 统计
    if (requestUsage && onUsage) {
      onUsage(requestUsage.prompt_tokens, requestUsage.completion_tokens, estimatedCompletionTokens);
    }

    // 流结束但未收到 [DONE]
    if (isInThinkingBlock && thinkingContent) {
      onThinking(thinkingContent);
    }
    onDone();
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      // 区分用户主动取消 vs 超时
      if (signal?.aborted) {
        onDone();
      } else {
        onError(tError('chat.error.timeout'));
      }
      return;
    }
    if (error instanceof TypeError) {
      onError(tError('chat.error.connectionFailed'));
      return;
    }
    onError(tError('chat.error.sendFailed', { message: error instanceof Error ? error.message : '未知错误' }));
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * 检查字符串末尾是否有部分标签匹配
 * 例如 "abc<thi" 可能是 "<think>" 的部分匹配
 */
function findPartialTag(text: string, tag: string): {
  found: boolean;
  prefix: string;
  suffix: string;
} {
  for (let len = Math.min(tag.length - 1, text.length); len >= 1; len--) {
    const tail = text.slice(-len);
    const tagStart = tag.slice(0, len);
    if (tail === tagStart) {
      return {
        found: true,
        prefix: text.slice(0, -len),
        suffix: tail,
      };
    }
  }
  return { found: false, prefix: text, suffix: '' };
}
