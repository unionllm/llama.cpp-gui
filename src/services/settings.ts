import { invoke } from '@tauri-apps/api/core';
import type { AppSettings } from '../types/settings';

export async function getSettings(): Promise<AppSettings> {
  return invoke('get_settings');
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  return invoke('save_settings', { settings });
}
