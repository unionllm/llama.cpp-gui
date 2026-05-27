export interface HfModelResult {
  id: string;
  author: string;
  modelName: string;
  downloads: number;
  likes: number;
  tags: string[];
  lastModified: string;
  capabilities: string[];
}

export interface HfFileInfo {
  filename: string;
  sizeBytes: number;
  sizeDisplay: string;
  quantization: string | null;
}

export interface DownloadTask {
  id: string;
  url: string;
  filename: string;
  targetPath: string;
  totalBytes: number;
  downloadedBytes: number;
  progressPercent: number;
  status: 'downloading' | 'paused' | 'completed' | 'error';
  speedBytesPerSec: number;
  error: string | null;
}
