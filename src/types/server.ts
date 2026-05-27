export interface ServerConfig {
  backendPath: string;
  modelPath: string;
  port: number;
  host: string;
  gpuLayers: number;
  contextSize: number;
  threads: number;
  batchSize: number;
  flashAttention: boolean;
  mmap: boolean;
  contBatching: boolean;
  splitMode: string;
  tensorSplit: string;
  mainGpu: number;
  mmprojPath: string | null;
  chatTemplate: string | null;
  enableThinking: boolean;
  customArgs: string[];
  // 扩展参数（前端专用，转换为 customArgs 传递给 Rust）
  ubatchSize: number;         // -ub
  parallel: number;           // --parallel/-np
  batchThreads: number;       // -tb
  mlock: boolean;             // --mlock
  jinja: boolean;             // --jinja
  keep: number;               // --keep
  nPredict: number;           // --n-predict (-1=无限)
  // 采样参数
  temperature: number;        // --temp
  topP: number;               // --top-p
  topK: number;               // --top-k
  minP: number;               // --min-p
  repeatPenalty: number;      // --repeat-penalty
  presencePenalty: number;    // --presence-penalty
  frequencyPenalty: number;   // --frequency-penalty
  mirostat: number;           // --mirostat (0/1/2)
  mirostatLr: number;         // --mirostat-lr
  mirostatEnt: number;        // --mirostat-ent
  seed: number;               // --seed (-1=随机)
  // 高级选项
  embeddings: boolean;        // --embeddings
  metrics: boolean;           // --metrics
  slots: boolean;             // --slots
  extraArgs: string;          // 自定义额外参数（空格分隔字符串）
  // 新增参数
  specType: string;           // --spec-type: "none" | "draft-mtp"
  specDraftNMax: number;      // --spec-draft-n-max: 默认 2
  cacheTypeK: string;         // --cache-type-k: 默认 "f16"
  cacheTypeV: string;         // --cache-type-v: 默认 "f16"
  noWarmup: boolean;          // --no-warmup: 默认 false
  noMmap: boolean;            // --no-mmap: 与 mmap 互斥（noMmap=true 时传 --no-mmap）
  // 前端 UI 状态（不传给 Rust 后端）
  multiGpuEnabled: boolean;   // 启用多GPU并行
  multimodalEnabled: boolean; // 启用多模态模型
  showAdvanced: boolean;      // 显示高级选项
  // 开发者开关
  cpuMoE: boolean;            // --cpu-moe
  verbose: boolean;           // --verbose
}

export interface ServerStatus {
  running: boolean;
  pid: number | null;
  port: number;
  modelName: string;
  uptimeSeconds: number;
  backendName: string;
}

export interface BackendInfo {
  name: string;
  path: string;
  version: string | null;
  exists: boolean;
}

export interface GpuInfo {
  index: number;
  name: string;
  vramTotalMb: number;
  vramUsedMb: number;
  vramFreeMb: number;
  utilizationPercent: number;
  temperature: number | null;
  memoryTemperature: number | null;
  driverVersion: string;
  cudaVersion: string | null;
  status: 'green' | 'yellow' | 'red';
}

export interface GpuMonitorData {
  gpus: GpuInfo[];
  hasNvidia: boolean;
  hasVulkan: boolean;
  cudaVersion: string | null;
  timestamp: number;
}

// ── System Monitor ────────────────────────────────────────────────

export interface SystemMonitorData {
  cpuUsagePercent: number;
  cpuTemperature: number | null;
  memoryTotalMb: number;
  memoryUsedMb: number;
  memoryUsagePercent: number;
  diskTotalGb: number;
  diskUsedGb: number;
  diskUsagePercent: number;
  diskReadSpeedMb: number;
  diskWriteSpeedMb: number;
}

/** Rust 原始类型（现已统一为 camelCase） */
export interface SystemMonitorDataRaw {
  cpuUsagePercent: number;
  cpuTemperature: number | null;
  memoryTotalMb: number;
  memoryUsedMb: number;
  memoryUsagePercent: number;
  diskTotalGb: number;
  diskUsedGb: number;
  diskUsagePercent: number;
  diskReadSpeedMb: number;
  diskWriteSpeedMb: number;
}

export function toSystemMonitorData(r: SystemMonitorDataRaw): SystemMonitorData {
  return { ...r };
}

/** Rust 后端 camelCase 原始类型 */
export interface ServerConfigRaw {
  backendPath: string;
  modelPath: string;
  port: number;
  host: string;
  gpuLayers: number;
  contextSize: number;
  threads: number;
  batchSize: number;
  flashAttention: boolean;
  mmap: boolean;
  contBatching: boolean;
  splitMode: string;
  tensorSplit: string;
  mainGpu: number;
  mmprojPath: string | null;
  chatTemplate: string | null;
  enableThinking: boolean;
  customArgs: string[];
}

export interface ServerStatusRaw {
  running: boolean;
  pid: number | null;
  port: number;
  modelName: string;
  uptimeSeconds: number;
  backendName: string;
}

export interface GpuInfoRaw {
  index: number;
  name: string;
  vramTotalMb: number;
  vramUsedMb: number;
  vramFreeMb: number;
  utilizationPercent: number;
  temperature: number | null;
  memoryTemperature: number | null;
  driverVersion: string;
  cudaVersion: string | null;
  status: string;
}

export interface GpuMonitorDataRaw {
  gpus: GpuInfoRaw[];
  hasNvidia: boolean;
  hasVulkan: boolean;
  cudaVersion: string | null;
  timestamp: number;
}

// ── 转换函数 ──────────────────────────────────────────────

export function toServerConfigRaw(c: ServerConfig): ServerConfigRaw {
  // 将扩展参数转换为 customArgs
  const extraCustomArgs: string[] = [];

  if (c.ubatchSize && c.ubatchSize !== 512) {
    extraCustomArgs.push('-ub', String(c.ubatchSize));
  }
  if (c.parallel && c.parallel !== 1) {
    extraCustomArgs.push('--parallel', String(c.parallel));
  }
  if (c.batchThreads && c.batchThreads > 0) {
    extraCustomArgs.push('-tb', String(c.batchThreads));
  }
  if (c.mlock) {
    extraCustomArgs.push('--mlock');
  }
  if (c.jinja && !c.enableThinking) {
    extraCustomArgs.push('--jinja');
  }
  if (c.keep && c.keep !== 0) {
    extraCustomArgs.push('--keep', String(c.keep));
  }
  if (c.nPredict && c.nPredict !== -1) {
    extraCustomArgs.push('--n-predict', String(c.nPredict));
  }
  // 采样参数
  if (c.temperature !== 0.8) {
    extraCustomArgs.push('--temp', String(c.temperature));
  }
  if (c.topP !== 0.95) {
    extraCustomArgs.push('--top-p', String(c.topP));
  }
  if (c.topK !== 40) {
    extraCustomArgs.push('--top-k', String(c.topK));
  }
  if (c.minP !== 0.05) {
    extraCustomArgs.push('--min-p', String(c.minP));
  }
  if (c.repeatPenalty !== 1.1) {
    extraCustomArgs.push('--repeat-penalty', String(c.repeatPenalty));
  }
  if (c.presencePenalty !== 0) {
    extraCustomArgs.push('--presence-penalty', String(c.presencePenalty));
  }
  if (c.frequencyPenalty !== 0) {
    extraCustomArgs.push('--frequency-penalty', String(c.frequencyPenalty));
  }
  if (c.mirostat !== 0) {
    extraCustomArgs.push('--mirostat', String(c.mirostat));
    extraCustomArgs.push('--mirostat-lr', String(c.mirostatLr));
    extraCustomArgs.push('--mirostat-ent', String(c.mirostatEnt));
  }
  if (c.seed !== -1) {
    extraCustomArgs.push('--seed', String(c.seed));
  }
  // 高级选项
  if (c.embeddings) {
    extraCustomArgs.push('--embeddings');
  }
  if (c.metrics) {
    extraCustomArgs.push('--metrics');
  }
  if (c.slots) {
    extraCustomArgs.push('--slots');
  }
  // MTP 推测解码
  if (c.specType && c.specType !== 'none') {
    extraCustomArgs.push('--spec-type', c.specType);
    extraCustomArgs.push('--spec-draft-n-max', String(c.specDraftNMax ?? 2));
  }
  // KV Cache 量化
  if (c.cacheTypeK && c.cacheTypeK !== 'f16') {
    extraCustomArgs.push('--cache-type-k', c.cacheTypeK);
  }
  if (c.cacheTypeV && c.cacheTypeV !== 'f16') {
    extraCustomArgs.push('--cache-type-v', c.cacheTypeV);
  }
  // No warmup
  if (c.noWarmup) {
    extraCustomArgs.push('--no-warmup');
  }
  // No mmap（优先级高于 mmap 字段）
  if (c.noMmap) {
    extraCustomArgs.push('--no-mmap');
  }
  // CPU MoE
  if (c.cpuMoE) {
    extraCustomArgs.push('--cpu-moe');
  }
  // Verbose
  if (c.verbose) {
    extraCustomArgs.push('--verbose');
  }
  // 额外自定义参数
  if (c.extraArgs && c.extraArgs.trim()) {
    const parts = c.extraArgs.trim().split(/\s+/);
    extraCustomArgs.push(...parts);
  }

  return {
    backendPath: c.backendPath,
    modelPath: c.modelPath,
    port: c.port,
    host: c.host,
    gpuLayers: c.gpuLayers,
    contextSize: c.contextSize,
    threads: c.threads,
    batchSize: c.batchSize,
    flashAttention: c.flashAttention,
    mmap: c.mmap,
    contBatching: c.contBatching,
    splitMode: c.splitMode,
    tensorSplit: c.tensorSplit,
    mainGpu: c.mainGpu,
    mmprojPath: c.mmprojPath,
    chatTemplate: c.chatTemplate,
    enableThinking: c.enableThinking,
    customArgs: [...c.customArgs, ...extraCustomArgs],
  };
}

export function toServerStatus(r: ServerStatusRaw): ServerStatus {
  return { ...r };
}

export function toGpuInfo(r: GpuInfoRaw): GpuInfo {
  return {
    index: r.index,
    name: r.name,
    vramTotalMb: r.vramTotalMb,
    vramUsedMb: r.vramUsedMb,
    vramFreeMb: r.vramFreeMb,
    utilizationPercent: r.utilizationPercent,
    temperature: r.temperature,
    memoryTemperature: r.memoryTemperature,
    driverVersion: r.driverVersion,
    cudaVersion: r.cudaVersion,
    status: r.status as GpuInfo['status'],
  };
}

export function toGpuMonitorData(r: GpuMonitorDataRaw): GpuMonitorData {
  return {
    gpus: r.gpus.map(toGpuInfo),
    hasNvidia: r.hasNvidia,
    hasVulkan: r.hasVulkan,
    cudaVersion: r.cudaVersion,
    timestamp: r.timestamp,
  };
}

// ── 默认值 ──────────────────────────────────────────────

export const defaultServerConfig: ServerConfig = {
  backendPath: '',
  modelPath: '',
  port: 8080,
  host: '127.0.0.1',
  gpuLayers: -1,
  contextSize: 4096,
  threads: 8,
  batchSize: 2048,
  flashAttention: false,
  mmap: true,
  contBatching: false,
  splitMode: 'layer',
  tensorSplit: '',
  mainGpu: 0,
  mmprojPath: null,
  chatTemplate: null,
  enableThinking: false,
  customArgs: [],
  // 扩展参数默认值
  ubatchSize: 512,
  parallel: 1,
  batchThreads: 0,
  mlock: false,
  jinja: false,
  keep: 0,
  nPredict: -1,
  // 采样参数默认值
  temperature: 0.8,
  topP: 0.95,
  topK: 40,
  minP: 0.05,
  repeatPenalty: 1.1,
  presencePenalty: 0,
  frequencyPenalty: 0,
  mirostat: 0,
  mirostatLr: 0.1,
  mirostatEnt: 5.0,
  seed: -1,
  // 高级选项默认值
  embeddings: false,
  metrics: false,
  slots: false,
  extraArgs: '',
  // 新增参数默认值
  specType: 'none',
  specDraftNMax: 2,
  cacheTypeK: 'f16',
  cacheTypeV: 'f16',
  noWarmup: false,
  noMmap: false,
  // 前端 UI 状态默认值
  multiGpuEnabled: false,
  multimodalEnabled: false,
  showAdvanced: false,
  // 开发者开关默认值
  cpuMoE: false,
  verbose: false,
};

export const defaultServerStatus: ServerStatus = {
  running: false,
  pid: null,
  port: 8080,
  modelName: '',
  uptimeSeconds: 0,
  backendName: '',
};
