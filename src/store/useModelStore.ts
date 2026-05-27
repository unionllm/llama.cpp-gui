import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ModelInfo, ModelProfile } from '../types/model';
import { scanModels as scanModelsService, saveModelProfile as saveModelProfileService } from '../services/models';

interface ModelStore {
  models: ModelInfo[];
  selectedModel: ModelInfo | null;
  profiles: ModelProfile[];
  modelsDir: string;
  viewMode: 'list' | 'grid';
  isScanning: boolean;
  // actions
  setModels: (models: ModelInfo[]) => void;
  selectModel: (model: ModelInfo | null) => void;
  setProfiles: (profiles: ModelProfile[]) => void;
  setModelsDir: (dir: string) => void;
  setViewMode: (mode: 'list' | 'grid') => void;
  scanModels: () => Promise<void>;
  saveProfile: (profile: ModelProfile) => Promise<void>;
  resetToDefaults: () => void;
}

export const useModelStore = create<ModelStore>()(
  persist(
    (set, get) => ({
      models: [],
      selectedModel: null,
      profiles: [],
      modelsDir: '',
      viewMode: 'list',
      isScanning: false,

      setModels: (models) => set({ models }),
      selectModel: (model) => set({ selectedModel: model }),
      setProfiles: (profiles) => set({ profiles }),
      setModelsDir: (dir) => set({ modelsDir: dir }),
      setViewMode: (mode) => set({ viewMode: mode }),

      scanModels: async () => {
        const { modelsDir } = get();
        if (!modelsDir) return;
        set({ isScanning: true });
        try {
          const models = await scanModelsService(modelsDir);
          set({ models });
        } catch (e) {
          console.error('扫描模型失败', e);
        } finally {
          set({ isScanning: false });
        }
      },

      saveProfile: async (profile: ModelProfile) => {
        await saveModelProfileService(profile);
        const { profiles } = get();
        const idx = profiles.findIndex((p) => p.modelPath === profile.modelPath);
        if (idx >= 0) {
          const next = [...profiles];
          next[idx] = profile;
          set({ profiles: next });
        } else {
          set({ profiles: [...profiles, profile] });
        }
      },

      resetToDefaults: () => {
        useModelStore.persist.clearStorage();
        set({
          modelsDir: '',
          viewMode: 'list',
          profiles: [],
          models: [],
          selectedModel: null,
        });
      },
    }),
    {
      name: 'uniollm-model-store',
      partialize: (state) => ({
        modelsDir: state.modelsDir,
        viewMode: state.viewMode,
        profiles: state.profiles,
      }),
    }
  )
);
