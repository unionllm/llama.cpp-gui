import { invoke } from '@tauri-apps/api/core';
import type {
  ServerConfig,
  ServerStatus,
  BackendInfo,
  GpuMonitorData,
  ServerStatusRaw,
  GpuMonitorDataRaw,
} from '../types/server';
import {
  toServerConfigRaw,
  toServerStatus,
  toGpuMonitorData,
} from '../types/server';
import type { ModelInfo } from '../types/model';
import type { BackendBranch } from './environment';
export type { BackendBranch } from './environment';

export async function startServer(config: ServerConfig): Promise<ServerStatus> {
  const raw = toServerConfigRaw(config);
  const result = await invoke<ServerStatusRaw>('start_server', { config: raw });
  return toServerStatus(result);
}

export async function stopServer(): Promise<void> {
  return invoke('stop_server');
}

export async function restartServer(config: ServerConfig): Promise<ServerStatus> {
  const raw = toServerConfigRaw(config);
  const result = await invoke<ServerStatusRaw>('restart_server', { config: raw });
  return toServerStatus(result);
}

export async function getServerStatus(): Promise<ServerStatus> {
  const result = await invoke<ServerStatusRaw>('get_server_status');
  return toServerStatus(result);
}

export async function getAvailableBackends(): Promise<BackendInfo[]> {
  return invoke<BackendInfo[]>('get_available_backends');
}

export async function startGpuMonitor(): Promise<void> {
  return invoke('start_gpu_monitor');
}

export async function stopGpuMonitor(): Promise<void> {
  return invoke('stop_gpu_monitor');
}

export async function getServerLogs(count: number): Promise<string[]> {
  return invoke('get_server_logs', { n: count });
}

export async function setWatchdog(enabled: boolean): Promise<boolean> {
  return invoke('set_watchdog', { enabled });
}

export async function getWatchdogStatus(): Promise<boolean> {
  return invoke('get_watchdog_status');
}

export async function getGpuInfo(): Promise<GpuMonitorData> {
  const result = await invoke<GpuMonitorDataRaw>('get_gpu_info');
  return toGpuMonitorData(result);
}

export async function scanModels(dir: string): Promise<ModelInfo[]> {
  return invoke<ModelInfo[]>('scan_models', { dir });
}

export async function getBackendBranches(backendsDir: string): Promise<BackendBranch[]> {
  return invoke<BackendBranch[]>('get_backend_branches', { backendsDir });
}

export interface RunningModelInfo {
  model: string;
  filePath: string;
  contextSize: number | null;
  trainingContext: number | null;
  modelSize: string | null;
  parameters: string | null;
  embeddingSize: number | null;
  vocabularySize: number | null;
  vocabularyType: string | null;
  parallelSlots: number | null;
  buildInfo: string | null;
}

export async function getRunningModelInfo(host: string, port: number): Promise<RunningModelInfo> {
  return invoke<RunningModelInfo>('get_running_model_info', { host, port });
}
