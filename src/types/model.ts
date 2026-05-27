export interface ModelInfo {
  path: string;
  filename: string;
  sizeBytes: number;
  sizeDisplay: string;
  quantization: string | null;
  parameters: string | null;
  architecture: string | null;
  hasMmproj: boolean;
  modifiedTime: string;
}

export interface ModelProfile {
  name: string;
  modelPath: string;
  backendPath: string;
  host: string;
  port: number;
  gpuLayers: number;
  contextSize: number;
  threads: number;
  threadsBatch: number;
  batchSize: number;
  ubatchSize: number;
  parallel: number;
  flashAttention: boolean;
  mmap: boolean;
  mlock: boolean;
  continuousBatching: boolean;
  cacheTypeK: string;
  cacheTypeV: string;
  splitMode: string;
  tensorSplit: string;
  mainGpu: number;
  temperature: number;
  topK: number;
  topP: number;
  minP: number;
  repeatPenalty: number;
  seed: number;
  mtpEnabled: boolean;
  mtpDraftNMax: number;
  noWarmup: boolean;
  noMmap: boolean;
  embeddings: boolean;
  metrics: boolean;
  slots: boolean;
  keep: number;
  nPredict: number;
  chatTemplate: string | null;
  enableThinking: boolean;
  jinja: boolean;
  multimodalEnabled: boolean;
  mmprojPath: string | null;
  customArgs: string[];
  extraArgs: string;
}
