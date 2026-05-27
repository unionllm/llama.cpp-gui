import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { invoke } from '@tauri-apps/api/core';
import type { ServerStatus, ServerConfig, BackendInfo, GpuInfo, SystemMonitorData } from '../types/server';
import { defaultServerConfig, defaultServerStatus } from '../types/server';
import type { AppSettings } from '../types/settings';
import * as serverService from '../services/server';

export interface TokenStats {
  currentSpeed: number;       // tokens/s 当前速度（基于 completion tokens）
  totalPromptTokens: number;  // 累计输入 tokens
  totalCompletionTokens: number; // 累计输出 tokens
  averageSpeed: number;
  lastUpdateTime: number;     // timestamp ms
}

const defaultTokenStats: TokenStats = {
  currentSpeed: 0,
  totalPromptTokens: 0,
  totalCompletionTokens: 0,
  averageSpeed: 0,
  lastUpdateTime: 0,
};

const defaultSystemMonitor: SystemMonitorData = {
  cpuUsagePercent: 0,
  cpuTemperature: null,
  memoryTotalMb: 0,
  memoryUsedMb: 0,
  memoryUsagePercent: 0,
  diskTotalGb: 0,
  diskUsedGb: 0,
  diskUsagePercent: 0,
  diskReadSpeedMb: 0,
  diskWriteSpeedMb: 0,
};

interface ServerStore {
  // 状态
  status: ServerStatus;
  config: ServerConfig;
  backends: BackendInfo[];
  gpus: GpuInfo[];
  logs: string[];
  watchdogEnabled: boolean;
  loading: boolean;
  systemMonitor: SystemMonitorData;
  tokenStats: TokenStats;
  cudaVersion: string | null;
  backendRefreshTrigger: number;
  // 当前请求实时 token 数据（不持久化）
  currentPromptTokens: number;
  currentCompletionTokens: number;

  // actions
  setStatus: (status: ServerStatus) => void;
  updateConfig: (partial: Partial<ServerConfig>) => void;
  setBackends: (backends: BackendInfo[]) => void;
  setGpus: (gpus: GpuInfo[]) => void;
  addLog: (line: string) => void;
  clearLogs: () => void;
  setWatchdogEnabled: (enabled: boolean) => void;
  setSystemMonitor: (data: SystemMonitorData) => void;
  updateTokenStats: (chunkTokens: number) => void;
  addRequestTokens: (promptTokens: number, completionTokens: number, estimatedCompletionTokens: number) => void;
  resetTokenStats: () => void;
  setCudaVersion: (version: string | null) => void;
  incrementBackendRefresh: () => void;
  setCurrentRequestTokens: (prompt: number, completion: number) => void;
  addCurrentCompletionTokens: (tokens: number) => void;
  resetCurrentRequestTokens: () => void;
  resetTokenTiming: () => void;
  startServer: () => Promise<void>;
  stopServer: () => Promise<void>;
  restartServer: () => Promise<void>;
  refreshStatus: () => Promise<void>;
  refreshBackends: () => Promise<void>;
  applyServerDefaults: () => Promise<void>;
  resetToDefaults: () => void;
}

export const useServerStore = create<ServerStore>()(
  persist(
    (set, get) => ({
  status: { ...defaultServerStatus },
  config: { ...defaultServerConfig },
  backends: [],
  gpus: [],
  logs: [],
  watchdogEnabled: false,
  loading: false,
  systemMonitor: { ...defaultSystemMonitor },
  tokenStats: { ...defaultTokenStats },
  cudaVersion: null,
  backendRefreshTrigger: 0,
  currentPromptTokens: 0,
  currentCompletionTokens: 0,

  setStatus: (status) => set({ status }),

  updateConfig: (partial) =>
    set((state) => ({ config: { ...state.config, ...partial } })),

  setBackends: (backends) => set({ backends }),

  setGpus: (gpus) => set({ gpus }),

  addLog: (line) =>
    set((state) => {
      const logs = [...state.logs, line];
      // 限制日志最多 2000 行
      if (logs.length > 2000) logs.splice(0, logs.length - 2000);
      return { logs };
    }),

  clearLogs: () => set({ logs: [] }),

  setWatchdogEnabled: (enabled) => set({ watchdogEnabled: enabled }),

  setSystemMonitor: (data) => set({ systemMonitor: data }),

  updateTokenStats: (chunkTokens) =>
    set((state) => {
      const now = Date.now();
      const prev = state.tokenStats;
      const elapsed = prev.lastUpdateTime > 0 ? (now - prev.lastUpdateTime) / 1000 : 0;

      // 如果距离上次更新超过 30 秒，视为新请求开始，只更新时间戳不计算速度
      if (elapsed > 30) {
        return {
          tokenStats: {
            ...prev,
            lastUpdateTime: now,
          },
        };
      }

      const currentSpeed = elapsed > 0 ? chunkTokens / elapsed : 0;
      const totalCompletion = prev.totalCompletionTokens + chunkTokens;
      // 指数移动平均
      const alpha = 0.3;
      const avgSpeed =
        prev.averageSpeed === 0
          ? currentSpeed
          : alpha * currentSpeed + (1 - alpha) * prev.averageSpeed;
      return {
        tokenStats: {
          currentSpeed,
          totalPromptTokens: prev.totalPromptTokens,
          totalCompletionTokens: totalCompletion,
          averageSpeed: avgSpeed,
          lastUpdateTime: now,
        },
      };
    }),

  addRequestTokens: (promptTokens, completionTokens, estimatedCompletionTokens) =>
    set((state) => {
      const prev = state.tokenStats;
      // 用 usage 实际值修正估算偏差
      const correction = completionTokens - estimatedCompletionTokens;
      return {
        tokenStats: {
          ...prev,
          totalPromptTokens: prev.totalPromptTokens + promptTokens,
          totalCompletionTokens: prev.totalCompletionTokens + correction,
          // 请求结束时更新 lastUpdateTime，避免下一个请求首块使用极旧的时戳
          lastUpdateTime: Date.now(),
        },
      };
    }),

  resetTokenStats: () => set({ tokenStats: { ...defaultTokenStats } }),

  setCudaVersion: (version) => set({ cudaVersion: version }),

  incrementBackendRefresh: () => set((s) => ({ backendRefreshTrigger: s.backendRefreshTrigger + 1 })),

  setCurrentRequestTokens: (prompt, completion) => set({ currentPromptTokens: prompt, currentCompletionTokens: completion }),

  addCurrentCompletionTokens: (tokens) => set((s) => ({ currentCompletionTokens: s.currentCompletionTokens + tokens })),

  resetCurrentRequestTokens: () => set({ currentPromptTokens: 0, currentCompletionTokens: 0 }),

  resetTokenTiming: () => set((state) => ({
    tokenStats: {
      ...state.tokenStats,
      lastUpdateTime: 0,
      currentSpeed: 0,
      averageSpeed: 0,
    },
  })),

  applyServerDefaults: async () => {
    try {
      const settings = await invoke<AppSettings>('get_settings');
      const config = get().config;
      const updates: Partial<ServerConfig> = {};

      if (config.host === '127.0.0.1' && settings.defaultHost) {
        updates.host = settings.defaultHost;
      }

      if (Object.keys(updates).length > 0) {
        get().updateConfig(updates);
      }
    } catch (e) {
      console.error('Failed to apply server defaults', e);
    }
  },

  startServer: async () => {
    set({ loading: true });
    try {
      await get().applyServerDefaults();
      const status = await serverService.startServer(get().config);
      set({ status, loading: false });
      // 加载新模型时重置 token 统计
      get().resetTokenStats();
    } catch (e) {
      set({ loading: false });
      throw e;
    }
  },

  stopServer: async () => {
    set({ loading: true });
    try {
      await serverService.stopServer();
      set({ status: { ...defaultServerStatus, port: get().config.port }, loading: false });
    } catch (e) {
      set({ loading: false });
      throw e;
    }
  },

  restartServer: async () => {
    set({ loading: true });
    try {
      const status = await serverService.restartServer(get().config);
      set({ status, loading: false });
    } catch (e) {
      set({ loading: false });
      throw e;
    }
  },

  refreshStatus: async () => {
    try {
      const status = await serverService.getServerStatus();
      set({ status });
    } catch (e) {
      console.error('Failed to refresh server status', e);
    }
  },

  refreshBackends: async () => {
    try {
      const backends = await serverService.getAvailableBackends();
      set({ backends });
    } catch (e) {
      console.error('Failed to refresh backends', e);
    }
  },

  resetToDefaults: () => {
    useServerStore.persist.clearStorage();
    set({
      config: { ...defaultServerConfig },
      tokenStats: { ...defaultTokenStats },
    });
  },
    }),
    {
      name: 'uniollm-server-store',
      partialize: (state) => ({
        config: state.config,
        tokenStats: state.tokenStats,
      }),
      merge: (persistedState, currentState) => {
        const merged = { ...currentState, ...(persistedState as Record<string, unknown>) } as ServerStore;
        // 兼容旧版 tokenStats（totalTokensGenerated → totalPromptTokens + totalCompletionTokens）
        const ts = (merged.tokenStats as unknown) as Record<string, unknown>;
        if (typeof ts.totalPromptTokens !== 'number') {
          const oldTotal = (ts.totalTokensGenerated as number) ?? 0;
          merged.tokenStats = {
            currentSpeed: (ts.currentSpeed as number) ?? 0,
            totalPromptTokens: 0,
            totalCompletionTokens: oldTotal,
            averageSpeed: (ts.averageSpeed as number) ?? 0,
            lastUpdateTime: (ts.lastUpdateTime as number) ?? 0,
          };
        }
        return merged;
      },
    }
  )
);
