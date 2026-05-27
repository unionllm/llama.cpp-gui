import { invoke } from '@tauri-apps/api/core';

export interface VersionInfo {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseNotes: string;
  downloadUrl: string;
  publishedAt: string;
}

export async function checkForUpdates(): Promise<VersionInfo> {
  return invoke<VersionInfo>('check_for_updates');
}
