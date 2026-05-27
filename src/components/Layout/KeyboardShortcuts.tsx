import { useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { useChatStore } from '../../store/useChatStore';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { invoke } from '@tauri-apps/api/core';

interface KeyboardShortcut {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  meta?: boolean;
  alt?: boolean;
  action: () => void;
  description: string;
}

export default function KeyboardShortcuts() {
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const currentPage = useAppStore((s) => s.currentPage);
  const setShortcutsDialogOpen = useAppStore((s) => s.setShortcutsDialogOpen);
  const isChatPage = currentPage === 'chat';

  const { clearMessages, createConversation, currentConversationId } = useChatStore();

  // 快捷键列表
  const shortcuts: KeyboardShortcut[] = [
    {
      key: '/',
      ctrl: true,
      description: '显示快捷键帮助',
      action: () => setShortcutsDialogOpen(true),
    },
    {
      key: 'Enter',
      ctrl: true,
      shift: false,
      description: '发送消息（聊天页）',
      action: () => {
        if (isChatPage) {
          const sendButton = document.querySelector('button[aria-label*="发送"]') as HTMLButtonElement;
          sendButton?.click();
        }
      },
    },
    {
      key: 'Enter',
      ctrl: true,
      shift: true,
      description: '换行（在输入框）',
      action: () => {
        const textarea = document.querySelector('textarea[placeholder*="输入消息"]') as HTMLTextAreaElement;
        if (textarea) {
          const start = textarea.selectionStart;
          const end = textarea.selectionEnd;
          const value = textarea.value;
          textarea.value = value.substring(0, start) + '\n' + value.substring(end);
          textarea.selectionStart = textarea.selectionEnd = start + 1;
          textarea.dispatchEvent(new Event('input', { bubbles: true }));
        }
      },
    },
    {
      key: 'k',
      ctrl: true,
      description: '清空对话',
      action: () => {
        if (isChatPage && currentConversationId) {
          clearMessages(currentConversationId);
          createConversation();
        }
      },
    },
    {
      key: 'd',
      ctrl: true,
      description: '切换主题',
      action: toggleTheme,
    },
    {
      key: '\\',
      ctrl: true,
      description: '切换侧边栏',
      action: toggleSidebar,
    },
    {
      key: 'q',
      ctrl: true,
      shift: true,
      description: '退出应用',
      action: async () => {
        try {
          await invoke('exit_app');
        } catch (e) {
          console.error('exit_app invoke failed, falling back to window.close()', e);
          const appWindow = getCurrentWindow();
          await appWindow.close();
        }
      },
    },
  ];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 忽略在输入框、文本区域中的快捷键
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLElement &&
        (e.target as HTMLElement).contentEditable === 'true'
      ) {
        return;
      }

      const modifiers = {
        ctrl: e.ctrlKey,
        shift: e.shiftKey,
        meta: e.metaKey,
        alt: e.altKey,
      };

      const match = shortcuts.find(
        (s) =>
          s.key === e.key.toLowerCase() &&
          s.ctrl === modifiers.ctrl &&
          s.shift === modifiers.shift &&
          s.meta === modifiers.meta &&
          s.alt === modifiers.alt
      );

      if (match) {
        e.preventDefault();
        match.action();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts, isChatPage]);

  return null;
}