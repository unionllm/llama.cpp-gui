import { create } from 'zustand';
import { listen } from '@tauri-apps/api/event';
import type { HfModelResult, HfFileInfo, DownloadTask } from '../types/download';
import { useModelStore } from './useModelStore';
import {
  searchHfModels,
  getHfModelFiles,
  searchModelScopeModels,
  getModelScopeModelFiles,
  startDownload as startDownloadApi,
  pauseDownload as pauseDownloadApi,
  resumeDownload as resumeDownloadApi,
  cancelDownload as cancelDownloadApi,
  getDownloadTasks,
} from '../services/download';

interface DownloadStore {
  searchResults: HfModelResult[];
  selectedModel: HfModelResult | null;
  modelFiles: HfFileInfo[];
  downloadTasks: DownloadTask[];
  searchQuery: string;
  isSearching: boolean;
  isLoadingFiles: boolean;
  source: 'huggingface' | 'modelscope';

  // actions
  setSearchQuery: (query: string) => void;
  setSource: (source: 'huggingface' | 'modelscope') => void;
  search: (query: string) => Promise<void>;
  selectModel: (model: HfModelResult) => Promise<void>;
  startDownload: (modelId: string, filename: string, targetDir: string) => Promise<void>;
  pauseDownload: (taskId: string) => Promise<void>;
  resumeDownload: (taskId: string) => Promise<void>;
  cancelDownload: (taskId: string) => Promise<void>;
  updateTask: (update: Partial<DownloadTask> & { id: string }) => void;
  initListeners: () => Promise<() => void>;
  refreshTasks: () => Promise<void>;
}

let unlistenFn: (() => void) | null = null;

export const useDownloadStore = create<DownloadStore>()((set, get) => ({
  searchResults: [],
  selectedModel: null,
  modelFiles: [],
  downloadTasks: [],
  searchQuery: '',
  isSearching: false,
  isLoadingFiles: false,
  source: 'huggingface',

  setSearchQuery: (query) => set({ searchQuery: query }),

  setSource: (source) => {
    set({ source, searchResults: [], selectedModel: null, modelFiles: [], searchQuery: '' });
  },

  search: async (query) => {
    set({ isSearching: true, searchQuery: query });
    try {
      const { source } = get();
      const results =
        source === 'modelscope'
          ? await searchModelScopeModels(query, 20)
          : await searchHfModels(query, 20);
      set({ searchResults: results, selectedModel: null, modelFiles: [] });
    } catch (error) {
      console.error('搜索模型失败:', error);
      set({ searchResults: [] });
    } finally {
      set({ isSearching: false });
    }
  },

  selectModel: async (model) => {
    set({ selectedModel: model, isLoadingFiles: true, modelFiles: [] });
    try {
      const { source } = get();
      const files =
        source === 'modelscope'
          ? await getModelScopeModelFiles(model.id)
          : await getHfModelFiles(model.id);
      set({ modelFiles: files });
    } catch (error) {
      console.error('获取模型文件失败:', error);
      set({ modelFiles: [] });
    } finally {
      set({ isLoadingFiles: false });
    }
  },

  startDownload: async (modelId, filename, targetDir) => {
    try {
      const { source } = get();
      const host = source === 'modelscope' ? 'modelscope.cn/models' : 'huggingface.co';
      const branch = source === 'modelscope' ? 'master' : 'main';
      const url = `https://${host}/${modelId}/resolve/${branch}/${filename}`;
      await startDownloadApi(url, targetDir, filename);
      // 刷新任务列表
      await get().refreshTasks();
    } catch (error) {
      console.error('启动下载失败:', error);
      throw error;
    }
  },

  pauseDownload: async (taskId) => {
    // 立即更新 UI 状态
    set((state) => ({
      downloadTasks: state.downloadTasks.map((t) =>
        t.id === taskId ? { ...t, status: 'paused' } : t
      ),
    }));
    try {
      await pauseDownloadApi(taskId);
    } catch (error) {
      // 恢复原状态
      set((state) => ({
        downloadTasks: state.downloadTasks.map((t) =>
          t.id === taskId ? { ...t, status: 'downloading' } : t
        ),
      }));
      console.error('暂停下载失败:', error);
    }
  },

  resumeDownload: async (taskId) => {
    // 立即更新 UI 状态
    set((state) => ({
      downloadTasks: state.downloadTasks.map((t) =>
        t.id === taskId ? { ...t, status: 'downloading' } : t
      ),
    }));
    try {
      await resumeDownloadApi(taskId);
    } catch (error) {
      // 恢复原状态
      set((state) => ({
        downloadTasks: state.downloadTasks.map((t) =>
          t.id === taskId ? { ...t, status: 'paused' } : t
        ),
      }));
      console.error('恢复下载失败:', error);
    }
  },

  cancelDownload: async (taskId) => {
    try {
      await cancelDownloadApi(taskId);
      // 从列表中移除
      set((state) => ({
        downloadTasks: state.downloadTasks.filter((t) => t.id !== taskId),
      }));
    } catch (error) {
      console.error('取消下载失败:', error);
    }
  },

  updateTask: (update: Partial<DownloadTask> & { id: string }) => {
    set((state) => {
      const exists = state.downloadTasks.some((t) => t.id === update.id);
      if (exists) {
        const prevTask = state.downloadTasks.find((t) => t.id === update.id);
        // 下载完成时自动刷新本地模型列表
        if (update.status === 'completed' && prevTask?.status !== 'completed') {
          useModelStore.getState().scanModels();
        }
        return {
          downloadTasks: state.downloadTasks.map((t) =>
            t.id === update.id ? { ...t, ...update } : t
          ),
        };
      }
      // 新任务：event payload 是完整 DownloadTask，追加到列表
      return {
        downloadTasks: [...state.downloadTasks, update as DownloadTask],
      };
    });
  },

  refreshTasks: async () => {
    try {
      const tasks = await getDownloadTasks();
      set({ downloadTasks: tasks });
    } catch (error) {
      console.error('获取下载任务列表失败:', error);
    }
  },

  initListeners: async () => {
    if (unlistenFn) return unlistenFn;

    const unlisten = await listen<DownloadTask>('download-progress', (event) => {
      const task = event.payload;
      get().updateTask(task);
    });

    unlistenFn = unlisten;

    // 初始化时获取已有任务
    await get().refreshTasks();

    return unlisten;
  },
}));
