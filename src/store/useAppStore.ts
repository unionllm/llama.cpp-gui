import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type PageName = 'chat' | 'server' | 'models' | 'settings';
export type ThemeMode = 'light' | 'dark' | 'matrix';

interface AppState {
  // 主题模式
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;

  // 侧边栏
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;

  // 当前页面
  currentPage: PageName;
  setCurrentPage: (page: PageName) => void;

  // 快捷键帮助对话框
  shortcutsDialogOpen: boolean;
  setShortcutsDialogOpen: (open: boolean) => void;

  // 退出确认对话框（由 tray quit 触发）
  exitDialogOpen: boolean;
  setExitDialogOpen: (open: boolean) => void;

  // 全局展示设置（来自 AppSettings，持久化到 Rust）
  showThinking: boolean;
  expandThinking: boolean;
  showRawOutput: boolean;
  showVerboseLogs: boolean;
  setDisplaySettings: (settings: { showThinking?: boolean; expandThinking?: boolean; showRawOutput?: boolean; showVerboseLogs?: boolean }) => void;

  // 恢复默认
  resetToDefaults: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      themeMode: 'dark',
      setThemeMode: (mode) => set({ themeMode: mode }),
      toggleTheme: () =>
        set((state) => {
          const modes: ThemeMode[] = ['light', 'dark', 'matrix'];
          const idx = modes.indexOf(state.themeMode);
          const next = modes[(idx + 1) % modes.length];
          return { themeMode: next };
        }),

      sidebarOpen: true,
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),

      currentPage: 'chat',
      setCurrentPage: (page) => set({ currentPage: page }),

      shortcutsDialogOpen: false,
      setShortcutsDialogOpen: (open) => set({ shortcutsDialogOpen: open }),

      exitDialogOpen: false,
      setExitDialogOpen: (open) => set({ exitDialogOpen: open }),

      // 全局展示设置
      showThinking: true,
      expandThinking: false,
      showRawOutput: false,
      showVerboseLogs: false,
      setDisplaySettings: (settings) =>
        set((state) => ({
          showThinking: settings.showThinking ?? state.showThinking,
          expandThinking: settings.expandThinking ?? state.expandThinking,
          showRawOutput: settings.showRawOutput ?? state.showRawOutput,
          showVerboseLogs: settings.showVerboseLogs ?? state.showVerboseLogs,
        })),

      resetToDefaults: () => {
        useAppStore.persist.clearStorage();
        set({
          themeMode: 'dark',
          sidebarOpen: true,
          currentPage: 'chat',
          showThinking: true,
          expandThinking: false,
          showRawOutput: false,
          showVerboseLogs: false,
        });
      },
    }),
    {
      name: 'uniollm-app-store',
      partialize: (state) => ({
        themeMode: state.themeMode,
        sidebarOpen: state.sidebarOpen,
        showThinking: state.showThinking,
        expandThinking: state.expandThinking,
        showRawOutput: state.showRawOutput,
        showVerboseLogs: state.showVerboseLogs,
      }),
    }
  )
);
