import { create } from 'zustand';
import type { Conversation, Message, ChatSettings } from '../types/chat';
import { saveConversations, loadConversations } from '../services/storage';

interface ChatState {
  conversations: Conversation[];
  currentConversationId: string | null;
  chatSettings: ChatSettings;
  isStreaming: boolean;
  abortController: AbortController | null;

  // 对话管理
  createConversation: () => string;
  deleteConversation: (id: string) => void;
  renameConversation: (id: string, title: string) => void;
  switchConversation: (id: string | null) => void;

  // 消息管理
  addMessage: (conversationId: string, message: Message) => void;
  updateMessage: (conversationId: string, messageId: string, updates: Partial<Message>) => void;
  deleteMessage: (conversationId: string, messageId: string) => void;
  clearMessages: (conversationId: string) => void;

  // 流式控制
  setIsStreaming: (streaming: boolean) => void;
  setAbortController: (controller: AbortController | null) => void;

  // 设置
  updateChatSettings: (settings: Partial<ChatSettings>) => void;

  // 持久化
  persistConversations: () => void;

  // 恢复默认
  resetToDefaults: () => void;
}

const defaultChatSettings: ChatSettings = {
  temperature: 0.7,
  topP: 0.9,
  topK: 40,
  maxTokens: 4096,
  systemPrompt: '',
  enableThinking: false,
  enableWebSearch: false,
};

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export const useChatStore = create<ChatState>()((set, get) => ({
  conversations: loadConversations(),
  currentConversationId: null,
  chatSettings: defaultChatSettings,
  isStreaming: false,
  abortController: null,

  createConversation: () => {
    const id = generateId();
    const now = Date.now();
    const conversation: Conversation = {
      id,
      title: '新对话',
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
    set((state) => ({
      conversations: [conversation, ...state.conversations],
      currentConversationId: id,
    }));
    get().persistConversations();
    return id;
  },

  deleteConversation: (id) => {
    set((state) => {
      const filtered = state.conversations.filter((c) => c.id !== id);
      const newCurrentId =
        state.currentConversationId === id
          ? filtered.length > 0
            ? filtered[0].id
            : null
          : state.currentConversationId;
      return {
        conversations: filtered,
        currentConversationId: newCurrentId,
      };
    });
    get().persistConversations();
  },

  renameConversation: (id, title) => {
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === id ? { ...c, title, updatedAt: Date.now() } : c
      ),
    }));
    get().persistConversations();
  },

  switchConversation: (id) => {
    set({ currentConversationId: id });
  },

  addMessage: (conversationId, message) => {
    set((state) => ({
      conversations: state.conversations.map((c) => {
        if (c.id !== conversationId) return c;
        const updated = {
          ...c,
          messages: [...c.messages, message],
          updatedAt: Date.now(),
        };
        // 自动从第一条用户消息生成标题
        if (c.messages.length === 0 && message.role === 'user') {
          updated.title = message.content.slice(0, 30) + (message.content.length > 30 ? '...' : '');
        }
        return updated;
      }),
    }));
    get().persistConversations();
  },

  updateMessage: (conversationId, messageId, updates) => {
    set((state) => ({
      conversations: state.conversations.map((c) => {
        if (c.id !== conversationId) return c;
        return {
          ...c,
          messages: c.messages.map((m) =>
            m.id === messageId ? { ...m, ...updates } : m
          ),
          updatedAt: Date.now(),
        };
      }),
    }));
  },

  deleteMessage: (conversationId, messageId) => {
    set((state) => ({
      conversations: state.conversations.map((c) => {
        if (c.id !== conversationId) return c;
        return {
          ...c,
          messages: c.messages.filter((m) => m.id !== messageId),
          updatedAt: Date.now(),
        };
      }),
    }));
    get().persistConversations();
  },

  clearMessages: (conversationId) => {
    set((state) => ({
      conversations: state.conversations.map((c) => {
        if (c.id !== conversationId) return c;
        return { ...c, messages: [], updatedAt: Date.now() };
      }),
    }));
    get().persistConversations();
  },

  setIsStreaming: (streaming) => {
    set({ isStreaming: streaming });
  },

  setAbortController: (controller) => {
    set({ abortController: controller });
  },

  updateChatSettings: (settings) => {
    set((state) => ({
      chatSettings: { ...state.chatSettings, ...settings },
    }));
  },

  persistConversations: () => {
    const { conversations } = get();
    saveConversations(conversations);
  },

  resetToDefaults: () => {
    localStorage.removeItem('uniollm-conversations');
    set({
      conversations: [],
      currentConversationId: null,
      chatSettings: { ...defaultChatSettings },
    });
  },
}));
