export interface AppSettings {
  theme: string;
  language: string;
  apiPort: number;
  modelsDir: string;
  backendsDir: string;
  defaultContextSize: number;
  defaultThreads: number;
  watchdogEnabled: boolean;
  watchdogDelay: number;
  defaultHost?: string;
  enableTelemetry?: boolean;
  // 展示开关（全局）
  showThinking: boolean;
  expandThinking: boolean;
  showRawOutput: boolean;
  showVerboseLogs: boolean;
  // 开发者开关（全局）
  cpuMoE: boolean;
  verbose: boolean;
  embeddings: boolean;
  contBatching: boolean;
}
