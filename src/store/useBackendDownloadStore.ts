import { create } from 'zustand';
import { listen } from '@tauri-apps/api/event';
import { cancelBackendDownload, pauseBackendDownload } from '../services/environment';

export interface BackendDownloadProgress {
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
}

export interface BackendDownloadTask {
  assetName: string;
  url: string;
  targetDir: string;
  extractDir?: string;
  status: 'downloading' | 'completed' | 'error' | 'paused';
  progress: BackendDownloadProgress | null;
  error: string | null;
  extractedPath?: string;
}

interface BackendDownloadStore {
  tasks: Record<string, BackendDownloadTask>;
  activeAsset: string | null;

  // Actions
  startDownload: (assetName: string, url: string, targetDir: string, extractDir?: string) => void;
  updateProgress: (assetName: string, progress: BackendDownloadProgress) => void;
  completeDownload: (assetName: string, extractedPath?: string) => void;
  failDownload: (assetName: string, error: string) => void;
  pauseDownload: (assetName: string) => Promise<void>;
  cancelDownload: (assetName: string) => Promise<void>;
  setActiveAsset: (name: string | null) => void;
  clearTask: (assetName: string) => void;
  clearAll: () => void;
  initListeners: () => void;
}

let initialized = false;

export const useBackendDownloadStore = create<BackendDownloadStore>((set, get) => ({
  tasks: {},
  activeAsset: null,

  startDownload: (assetName, url, targetDir, extractDir) => {
    set((state) => ({
      tasks: {
        ...state.tasks,
        [assetName]: {
          assetName,
          url,
          targetDir,
          extractDir,
          status: 'downloading',
          progress: null,
          error: null,
        },
      },
      activeAsset: assetName,
    }));
  },

  updateProgress: (assetName, progress) => {
    set((state) => {
      const task = state.tasks[assetName];
      if (!task) return state;
      return {
        tasks: {
          ...state.tasks,
          [assetName]: { ...task, progress },
        },
      };
    });
  },

  completeDownload: (assetName, extractedPath) => {
    set((state) => {
      const task = state.tasks[assetName];
      if (!task) return state;
      return {
        tasks: {
          ...state.tasks,
          [assetName]: { ...task, status: 'completed', extractedPath },
        },
      };
    });
  },

  failDownload: (assetName, error) => {
    set((state) => {
      const task = state.tasks[assetName];
      if (!task) return state;
      // Don't override paused/cancelled status (user-initiated)
      if (task.status !== 'downloading') return state;
      return {
        tasks: {
          ...state.tasks,
          [assetName]: { ...task, status: 'error', error },
        },
      };
    });
  },

  pauseDownload: async (assetName) => {
    const task = get().tasks[assetName];
    if (!task || task.status !== 'downloading') return;
    // Set status to paused first, before sending cancel signal
    set((state) => ({
      tasks: {
        ...state.tasks,
        [assetName]: { ...task, status: 'paused' },
      },
    }));
    try {
      await pauseBackendDownload(task.url);
    } catch (e) {
      console.error('暂停下载失败:', e);
    }
  },

  cancelDownload: async (assetName) => {
    const task = get().tasks[assetName];
    if (!task) return;
    // Remove task immediately from store
    set((state) => {
      const { [assetName]: _, ...rest } = state.tasks;
      return { tasks: rest };
    });
    try {
      await cancelBackendDownload(task.url);
    } catch (e) {
      console.error('取消下载失败:', e);
    }
  },

  setActiveAsset: (name) => set({ activeAsset: name }),

  clearTask: (assetName) => {
    set((state) => {
      const { [assetName]: _, ...rest } = state.tasks;
      return { tasks: rest };
    });
  },

  clearAll: () => set({ tasks: {}, activeAsset: null }),

  initListeners: () => {
    if (initialized) return;
    initialized = true;

    listen<{
      url: string;
      downloaded_bytes: number;
      total_bytes: number;
      progress_percent: number;
    }>('llama-download-progress', (event) => {
      const tasks = get().tasks;
      const matchedTask = Object.values(tasks).find(t => t.url === event.payload.url);
      if (matchedTask) {
        get().updateProgress(matchedTask.assetName, {
          percent: event.payload.progress_percent,
          downloadedBytes: event.payload.downloaded_bytes,
          totalBytes: event.payload.total_bytes,
        });
      }
    }).then(() => {
      // listener registered, runs for app lifetime
    });
  },
}));
