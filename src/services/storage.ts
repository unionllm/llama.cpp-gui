import type { Conversation } from '../types/chat';

const STORAGE_KEY = 'uniollm-conversations';

// Maximum number of conversations to keep (prevents localStorage bloat)
const MAX_CONVERSATIONS = 100;

// Maximum messages per conversation
const MAX_MESSAGES_PER_CONVERSATION = 500;

/** Prune conversations: keep only the most recent MAX_CONVERSATIONS */
export function pruneConversations(conversations: Conversation[]): Conversation[] {
  if (conversations.length <= MAX_CONVERSATIONS) return conversations;
  const pruned = conversations.slice(0, MAX_CONVERSATIONS);
  // Log warning so users can notice via console
  console.warn(`Conversations pruned: ${conversations.length} → ${pruned.length}. Consider deleting old conversations.`);
  return pruned;
}

/** Prune messages in each conversation */
export function pruneMessages(conversations: Conversation[]): Conversation[] {
  return conversations.map((c) => ({
    ...c,
    messages: c.messages.slice(-MAX_MESSAGES_PER_CONVERSATION),
  }));
}

/** Check if localStorage is near capacity */
export function checkStorageQuota(): { ok: boolean; usedMB: number; estimatedRemainingMB: number } {
  const data = localStorage.getItem(STORAGE_KEY);
  const usedMB = data ? (new Blob([data]).size / (1024 * 1024)) : 0;
  // Estimate: most browsers give 5-10MB for localStorage
  return {
    ok: usedMB < 8, // Safe threshold: 8MB (more lenient for modern browsers)
    usedMB: Math.round(usedMB * 100) / 100,
    estimatedRemainingMB: Math.round((10 - usedMB) * 100) / 100,
  };
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    const pruned = pruneMessages(pruneConversations(conversations));
    const data = JSON.stringify(pruned);
    const quota = checkStorageQuota();
    if (!quota.ok) {
      console.warn(`localStorage 接近配额上限 (${quota.usedMB}MB)，对话记录已自动裁剪。如需清理历史记录，请前往设置。`);
    }
    localStorage.setItem(STORAGE_KEY, data);
  } catch (error) {
    console.error('保存对话失败:', error);
  }
}

export function loadConversations(): Conversation[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return [];
    return JSON.parse(data) as Conversation[];
  } catch (error) {
    console.error('加载对话失败:', error);
    return [];
  }
}
