import { invoke } from '@tauri-apps/api/core';

export interface EnvironmentStatus {
  hasNvidiaGpu: boolean;
  nvidiaDriverVersion: string | null;
  cudaAvailable: boolean;
  llamaCppFound: boolean;
  llamaCppPath: string | null;
  llamaCppVersion: string | null;
  recommendedBackend: string;
}

export interface GithubRelease {
  tagName: string;
  name: string;
  publishedAt: string;
  assets: GithubAsset[];
}

export interface GithubAsset {
  name: string;
  size: number;
  browserDownloadUrl: string;
}

export interface BackendBranch {
  id: string;
  name: string;
  description: string;
  features: string[];
  githubRepo: string;
  supportsMtp: boolean;
  installedVersion: string | null;
  latestVersion: string | null;
  installPath: string | null;
}

export async function checkEnvironment(backendsDir: string): Promise<EnvironmentStatus> {
  return invoke('check_environment', { backendsDir });
}

export async function getLatestLlamaRelease(): Promise<GithubRelease> {
  return invoke('get_latest_llama_release');
}

export async function downloadLlamaCpp(
  url: string,
  targetDir: string,
  extractDir?: string,   // 可选：指定解压目标目录（用于 cudart 等库）
): Promise<string> {
  // Tauri 2: invoke 参数用 camelCase，框架自动映射到 Rust snake_case
  return invoke('download_llama_cpp', {
    url,
    targetDir,
    extractDir: extractDir ?? null,
  });
}

export async function getBackendBranches(backendsDir: string): Promise<BackendBranch[]> {
  return invoke('get_backend_branches', { backendsDir });
}

export async function getBranchRelease(githubRepo: string): Promise<GithubRelease> {
  return invoke('get_branch_release', { githubRepo });
}

export async function detectCudaLibs(backendsDir: string): Promise<boolean> {
  return invoke<boolean>('detect_cuda_libs', { backendsDir });
}

export async function copyCudaLibs(sourceDir: string, targetDir: string): Promise<string[]> {
  return invoke<string[]>('copy_cuda_libs', { sourceDir, targetDir });
}

export async function detectSystemCudaVersion(): Promise<string | null> {
  return invoke<string | null>('detect_system_cuda_version');
}

export async function cancelBackendDownload(url: string): Promise<void> {
  return invoke('cancel_backend_download', { url });
}

export async function pauseBackendDownload(url: string): Promise<void> {
  return invoke('pause_backend_download', { url });
}
