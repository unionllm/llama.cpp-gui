import { invoke } from '@tauri-apps/api/core';
import type { HfModelResult, HfFileInfo, DownloadTask } from '../types/download';

export async function searchHfModels(
  query: string,
  limit: number,
  author?: string,
  sort?: string,
): Promise<HfModelResult[]> {
  return invoke('search_hf_models', { query, limit, author, sort });
}

export async function getHfModelFiles(modelId: string): Promise<HfFileInfo[]> {
  return invoke('get_hf_model_files', { modelId });
}

export async function searchModelScopeModels(query: string, limit: number): Promise<HfModelResult[]> {
  return invoke('search_modelscope_models', { query, limit });
}

export async function getModelScopeModelFiles(modelId: string): Promise<HfFileInfo[]> {
  return invoke('get_modelscope_model_files', { modelId });
}

export async function startDownload(url: string, targetDir: string, filename: string): Promise<string> {
  return invoke('start_download', { url, targetDir, filename });
}

export async function pauseDownload(taskId: string): Promise<void> {
  return invoke('pause_download', { taskId });
}

export async function resumeDownload(taskId: string): Promise<void> {
  return invoke('resume_download', { taskId });
}

export async function cancelDownload(taskId: string): Promise<void> {
  return invoke('cancel_download', { taskId });
}

export async function getDownloadTasks(): Promise<DownloadTask[]> {
  return invoke('get_download_tasks');
}
