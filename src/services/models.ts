import { invoke } from '@tauri-apps/api/core';
import type { ModelInfo, ModelProfile } from '../types/model';

export async function scanModels(dir: string): Promise<ModelInfo[]> {
  return invoke('scan_models', { dir });
}

export async function getModelInfo(path: string): Promise<ModelInfo> {
  return invoke('get_model_info', { path });
}

export async function detectMmproj(modelPath: string): Promise<string | null> {
  return invoke('detect_mmproj', { modelPath });
}

export async function getModelProfile(modelPath: string): Promise<ModelProfile | null> {
  return invoke('get_model_profile', { modelPath });
}

export async function saveModelProfile(profile: ModelProfile): Promise<void> {
  return invoke('save_model_profile', { profile });
}

export async function getAllProfiles(): Promise<ModelProfile[]> {
  return invoke('get_all_profiles');
}
