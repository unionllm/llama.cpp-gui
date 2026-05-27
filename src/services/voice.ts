import { invoke } from '@tauri-apps/api/core';

export interface VoiceConfig {
  whisper_model: string;       // "tiny" | "base" | "small" | "medium" | "large-v3"
  tts_enabled: boolean;
  language: string;            // "zh-cn" | "en" | "ja"
  speed: number;               // 0.5 ~ 2.0
  mode: string;                // "push_to_talk" | "always_listen"
  voice_clone_path: string | null;
  tts_voice: string | null;    // edge-tts 声音名称
}

export interface VoiceStatus {
  whisper_ready: boolean;
  tts_ready: boolean;
  is_recording: boolean;
  is_speaking: boolean;
}

export interface VoiceDepsStatus {
  python_available: boolean;
  python_version: string | null;
  faster_whisper_available: boolean;
  edge_tts_available: boolean;
  ffmpeg_available: boolean;
  missing: string[];
}

export const defaultVoiceConfig: VoiceConfig = {
  whisper_model: 'base',
  tts_enabled: true,
  language: 'zh-cn',
  speed: 1.0,
  mode: 'push_to_talk',
  voice_clone_path: null,
  tts_voice: 'zh-CN-XiaoxiaoNeural',
};

// 语言对应的默认 edge-tts 声音
export const LANGUAGE_VOICES: Record<string, string> = {
  'zh-cn': 'zh-CN-XiaoxiaoNeural',
  'zh-tw': 'zh-TW-HsiaoChenNeural',
  'en': 'en-US-JennyNeural',
  'ja': 'ja-JP-NanamiNeural',
  'ko': 'ko-KR-SunHiNeural',
  'fr': 'fr-FR-DeniseNeural',
  'de': 'de-DE-KatjaNeural',
  'es': 'es-ES-ElviraNeural',
  'ru': 'ru-RU-SvetlanaNeural',
};

export const WHISPER_MODELS = [
  { value: 'tiny', label: 'Tiny（最快，精度低）' },
  { value: 'base', label: 'Base（推荐，平衡）' },
  { value: 'small', label: 'Small（较慢，精度好）' },
  { value: 'medium', label: 'Medium（慢，高精度）' },
  { value: 'large-v3', label: 'Large-v3（最慢，最高精度）' },
];

export const SUPPORTED_LANGUAGES = [
  { value: 'zh-cn', label: '中文（简体）' },
  { value: 'zh-tw', label: '中文（繁体）' },
  { value: 'en', label: 'English' },
  { value: 'ja', label: '日本語' },
  { value: 'ko', label: '한국어' },
  { value: 'fr', label: 'Français' },
  { value: 'de', label: 'Deutsch' },
  { value: 'es', label: 'Español' },
  { value: 'ru', label: 'Русский' },
];

/**
 * 获取当前语音状态
 */
export async function getVoiceStatus(): Promise<VoiceStatus> {
  return invoke<VoiceStatus>('get_voice_status');
}

/**
 * 开始录音（标记服务端录音状态）
 */
export async function startRecording(): Promise<void> {
  return invoke<void>('start_recording');
}

/**
 * 停止录音并转写
 * @param audioBase64 前端 WebAudio API 录制的 base64 WAV 数据
 * @param whisperModel Whisper 模型大小
 * @param language 语言
 */
export async function stopRecording(
  audioBase64?: string,
  whisperModel?: string,
  language?: string,
): Promise<string> {
  return invoke<string>('stop_recording', {
    audioBase64: audioBase64 ?? null,
    whisperModel: whisperModel ?? 'base',
    language: language ?? 'zh',
  });
}

/**
 * TTS 播放文本
 */
export async function speakText(text: string, config: VoiceConfig): Promise<void> {
  return invoke<void>('speak_text', { text, config });
}

/**
 * 停止 TTS 播放
 */
export async function stopSpeaking(): Promise<void> {
  return invoke<void>('stop_speaking');
}

/**
 * 检查语音依赖是否安装
 */
export async function checkVoiceDependencies(): Promise<VoiceDepsStatus> {
  return invoke<VoiceDepsStatus>('check_voice_dependencies');
}

// ──────── WebAudio 录音工具 ────────

export interface AudioRecorder {
  start: () => Promise<void>;
  stop: () => Promise<string>; // 返回 base64 WAV
  isRecording: () => boolean;
}

/**
 * 创建基于 WebAudio API 的录音器
 */
export function createAudioRecorder(): AudioRecorder {
  let mediaRecorder: MediaRecorder | null = null;
  let chunks: Blob[] = [];
  let stream: MediaStream | null = null;

  return {
    async start() {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunks = [];
      mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      mediaRecorder.start(100);
    },

    async stop(): Promise<string> {
      return new Promise((resolve, reject) => {
        if (!mediaRecorder) {
          reject(new Error('录音器未初始化'));
          return;
        }
        mediaRecorder.onstop = async () => {
          const blob = new Blob(chunks, { type: 'audio/webm' });
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = reader.result as string;
            resolve(result); // data:audio/webm;base64,...
          };
          reader.readAsDataURL(blob);

          // 停止所有音轨
          stream?.getTracks().forEach((t) => t.stop());
          stream = null;
        };
        mediaRecorder.stop();
      });
    },

    isRecording(): boolean {
      return mediaRecorder?.state === 'recording';
    },
  };
}
