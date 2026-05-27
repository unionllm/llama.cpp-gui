use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::process::Command;
use std::sync::Mutex;
use tauri::State;

/// 全局录音状态（存储临时录音文件路径）
pub struct VoiceRecordingState {
    pub recording: Mutex<Option<RecordingSession>>,
    pub speaking: Mutex<bool>,
}

pub struct RecordingSession {
    pub temp_file: PathBuf,
}

impl VoiceRecordingState {
    pub fn new() -> Self {
        Self {
            recording: Mutex::new(None),
            speaking: Mutex::new(false),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VoiceConfig {
    pub whisper_model: String, // "tiny" | "base" | "small" | "medium" | "large-v3"
    pub tts_enabled: bool,
    pub language: String,                   // "zh-cn" | "en" | "ja" 等
    pub speed: f32,                         // 0.5 ~ 2.0
    pub mode: String,                       // "push_to_talk" | "always_listen"
    pub voice_clone_path: Option<String>,   // 克隆声音文件路径
    pub tts_voice: Option<String>,          // edge-tts 声音名称
}

impl Default for VoiceConfig {
    fn default() -> Self {
        Self {
            whisper_model: "base".to_string(),
            tts_enabled: true,
            language: "zh-cn".to_string(),
            speed: 1.0,
            mode: "push_to_talk".to_string(),
            voice_clone_path: None,
            tts_voice: Some("zh-CN-XiaoxiaoNeural".to_string()),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VoiceStatus {
    pub whisper_ready: bool,
    pub tts_ready: bool,
    pub is_recording: bool,
    pub is_speaking: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VoiceDepsStatus {
    pub python_available: bool,
    pub python_version: Option<String>,
    pub faster_whisper_available: bool,
    pub edge_tts_available: bool,
    pub ffmpeg_available: bool,
    pub missing: Vec<String>,
}

/// 为 Command 添加 CREATE_NO_WINDOW 标志（仅 Windows）
#[cfg(target_os = "windows")]
fn no_window(cmd: &mut Command) {
    use std::os::windows::process::CommandExt as _;
    cmd.creation_flags(0x08000000);
}
#[cfg(not(target_os = "windows"))]
fn no_window(_cmd: &mut Command) {}

/// 检测 Python 是否可用及版本
fn detect_python() -> (bool, Option<String>) {
    for cmd in &["python", "python3"] {
        let mut c = Command::new(cmd);
        c.arg("--version");
        no_window(&mut c);
        if let Ok(output) = c.output() {
            if output.status.success() {
                let version = String::from_utf8_lossy(&output.stdout)
                    .trim()
                    .to_string();
                let version = if version.is_empty() {
                    String::from_utf8_lossy(&output.stderr).trim().to_string()
                } else {
                    version
                };
                return (true, Some(version));
            }
        }
    }
    (false, None)
}

/// 检测 Python 包是否已安装
fn check_python_package(package: &str) -> bool {
    for cmd in &["python", "python3"] {
        let mut c = Command::new(cmd);
        c.args(["-c", &format!("import {}", package)]);
        no_window(&mut c);
        if let Ok(output) = c.output() {
            if output.status.success() {
                return true;
            }
        }
    }
    false
}

/// 检测 ffmpeg 是否可用
fn detect_ffmpeg() -> bool {
    let mut c = Command::new("ffmpeg");
    c.arg("-version");
    no_window(&mut c);
    c.output().map(|o| o.status.success()).unwrap_or(false)
}

/// 获取脚本目录
fn get_scripts_dir() -> PathBuf {
    // 在开发模式下，从 src-tauri/scripts/ 读取
    // 在打包后，从资源目录读取
    let mut path = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    path.push("scripts");
    path
}

/// 获取临时目录
fn get_temp_dir() -> PathBuf {
    std::env::temp_dir().join("uniollm_voice")
}

/// 确保临时目录存在
fn ensure_temp_dir() -> Result<PathBuf, String> {
    let dir = get_temp_dir();
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("创建临时目录失败: {}", e))?;
    Ok(dir)
}

// ─────────────────────── Tauri 命令 ───────────────────────

#[tauri::command]
pub async fn get_voice_status(
    state: State<'_, VoiceRecordingState>,
) -> Result<VoiceStatus, String> {
    let is_recording = state.recording.lock().unwrap().is_some();
    let is_speaking = *state.speaking.lock().unwrap();

    // 快速检测 whisper / tts 依赖
    let whisper_ready = check_python_package("faster_whisper");
    let tts_ready = check_python_package("edge_tts");

    Ok(VoiceStatus {
        whisper_ready,
        tts_ready,
        is_recording,
        is_speaking,
    })
}

#[tauri::command]
pub async fn start_recording(
    state: State<'_, VoiceRecordingState>,
) -> Result<(), String> {
    let temp_dir = ensure_temp_dir()?;
    let temp_file = temp_dir.join(format!(
        "recording_{}.wav",
        chrono::Utc::now().timestamp_millis()
    ));

    // 使用 Python sounddevice 录音脚本（非阻塞，后台运行）
    let scripts_dir = get_scripts_dir();
    let record_script = scripts_dir.join("record_audio.py");

    // 标记录音开始（真实录音由前端 WebAudio API 负责，Rust 端只管理状态）
    let mut recording = state.recording.lock().unwrap();
    *recording = Some(RecordingSession {
        temp_file,
    });

    println!("[Voice] 开始录音，脚本路径: {:?}", record_script);
    Ok(())
}

#[tauri::command]
pub async fn stop_recording(
    state: State<'_, VoiceRecordingState>,
    audio_base64: Option<String>, // 前端传入 base64 编码的 WAV 数据
    whisper_model: Option<String>,
    language: Option<String>,
) -> Result<String, String> {
    let temp_dir = ensure_temp_dir()?;
    
    // 确定音频文件路径
    let audio_path = {
        let mut recording = state.recording.lock().unwrap();
        let session = recording.take();
        session.map(|s| s.temp_file)
    };

    let audio_path = if let Some(b64) = audio_base64 {
        // 前端传入 base64 音频数据，解码保存
        use std::io::Write;
        let data = base64_decode(&b64)?;
        let path = temp_dir.join(format!(
            "audio_{}.wav",
            chrono::Utc::now().timestamp_millis()
        ));
        let mut file = std::fs::File::create(&path)
            .map_err(|e| format!("创建音频文件失败: {}", e))?;
        file.write_all(&data)
            .map_err(|e| format!("写入音频数据失败: {}", e))?;
        path
    } else if let Some(p) = audio_path {
        p
    } else {
        return Err("无录音会话，请先调用 start_recording".to_string());
    };

    // 调用 whisper_transcribe.py
    let scripts_dir = get_scripts_dir();
    let whisper_script = scripts_dir.join("whisper_transcribe.py");

    let model = whisper_model.unwrap_or_else(|| "base".to_string());
    let lang = language.unwrap_or_else(|| "zh".to_string());

    let python_cmd = if cfg!(windows) { "python" } else { "python3" };

    let mut whisper_cmd = Command::new(python_cmd);
    whisper_cmd.args([
        whisper_script.to_str().ok_or("脚本路径无效")?,
        &model,
        audio_path.to_str().ok_or("音频路径无效")?,
        &lang,
    ]);
    no_window(&mut whisper_cmd);
    let output = whisper_cmd
        .output()
        .map_err(|e| format!("启动 whisper 脚本失败: {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("Whisper 转写失败: {}", stderr));
    }

    let text = String::from_utf8_lossy(&output.stdout).trim().to_string();
    
    // 清理临时音频文件
    let _ = std::fs::remove_file(&audio_path);

    println!("[Voice] 转写结果: {}", text);
    Ok(text)
}

#[tauri::command]
pub async fn speak_text(
    text: String,
    config: VoiceConfig,
    state: State<'_, VoiceRecordingState>,
) -> Result<(), String> {
    if text.trim().is_empty() {
        return Ok(());
    }

    let temp_dir = ensure_temp_dir()?;
    let output_file = temp_dir.join(format!(
        "tts_{}.mp3",
        chrono::Utc::now().timestamp_millis()
    ));

    let scripts_dir = get_scripts_dir();
    let tts_script = scripts_dir.join("tts_speak.py");

    // edge-tts 声音映射
    let voice = config.tts_voice.unwrap_or_else(|| {
        match config.language.as_str() {
            "zh-cn" | "zh" => "zh-CN-XiaoxiaoNeural".to_string(),
            "en" => "en-US-JennyNeural".to_string(),
            "ja" => "ja-JP-NanamiNeural".to_string(),
            "ko" => "ko-KR-SunHiNeural".to_string(),
            _ => "zh-CN-XiaoxiaoNeural".to_string(),
        }
    });

    let python_cmd = if cfg!(windows) { "python" } else { "python3" };

    // 先生成 TTS 音频文件
    let mut tts_cmd = Command::new(python_cmd);
    tts_cmd.args([
        tts_script.to_str().ok_or("TTS 脚本路径无效")?,
        &voice,
        &text,
        output_file.to_str().ok_or("输出路径无效")?,
        &config.speed.to_string(),
    ]);
    no_window(&mut tts_cmd);
    let output = tts_cmd
        .output()
        .map_err(|e| format!("启动 TTS 脚本失败: {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("TTS 生成失败: {}", stderr));
    }

    // 标记正在播放
    {
        let mut speaking = state.speaking.lock().unwrap();
        *speaking = true;
    }

    // 使用系统默认播放器播放（跨平台）
    let play_result = play_audio_file(&output_file);

    {
        let mut speaking = state.speaking.lock().unwrap();
        *speaking = false;
    }

    // 清理临时文件
    let _ = std::fs::remove_file(&output_file);

    play_result
}

#[tauri::command]
pub async fn stop_speaking(
    state: State<'_, VoiceRecordingState>,
) -> Result<(), String> {
    let mut speaking = state.speaking.lock().unwrap();
    *speaking = false;
    // 实际实现中可发送信号给播放进程
    // 这里简化处理，标记状态即可
    println!("[Voice] 停止播放");
    Ok(())
}

#[tauri::command]
pub async fn check_voice_dependencies() -> Result<VoiceDepsStatus, String> {
    let (python_available, python_version) = detect_python();
    let faster_whisper_available = if python_available {
        check_python_package("faster_whisper")
    } else {
        false
    };
    let edge_tts_available = if python_available {
        check_python_package("edge_tts")
    } else {
        false
    };
    let ffmpeg_available = detect_ffmpeg();

    let mut missing = Vec::new();
    if !python_available {
        missing.push("Python 3.8+".to_string());
    }
    if !faster_whisper_available {
        missing.push("faster-whisper (pip install faster-whisper)".to_string());
    }
    if !edge_tts_available {
        missing.push("edge-tts (pip install edge-tts)".to_string());
    }
    if !ffmpeg_available {
        missing.push("ffmpeg".to_string());
    }

    Ok(VoiceDepsStatus {
        python_available,
        python_version,
        faster_whisper_available,
        edge_tts_available,
        ffmpeg_available,
        missing,
    })
}

// ─────────────────────── 辅助函数 ───────────────────────

/// 简单的 base64 解码（不依赖额外 crate）
fn base64_decode(input: &str) -> Result<Vec<u8>, String> {
    // 去除 data URL 前缀（如 "data:audio/wav;base64,"）
    let b64 = if let Some(idx) = input.find(',') {
        &input[idx + 1..]
    } else {
        input
    };

    // 使用标准库实现简单 base64 解码
    decode_base64(b64).map_err(|e| format!("base64 解码失败: {}", e))
}

fn decode_base64(input: &str) -> Result<Vec<u8>, String> {
    const CHARS: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    
    let input = input.trim().replace('\n', "").replace('\r', "");
    let mut result = Vec::new();
    let bytes = input.as_bytes();
    
    let char_to_val = |c: u8| -> Result<u8, String> {
        if c == b'=' {
            return Ok(0);
        }
        CHARS.iter().position(|&x| x == c)
            .map(|p| p as u8)
            .ok_or_else(|| format!("无效的 base64 字符: {}", c as char))
    };

    let mut i = 0;
    while i + 3 < bytes.len() {
        let b0 = char_to_val(bytes[i])?;
        let b1 = char_to_val(bytes[i + 1])?;
        let b2 = char_to_val(bytes[i + 2])?;
        let b3 = char_to_val(bytes[i + 3])?;

        result.push((b0 << 2) | (b1 >> 4));
        if bytes[i + 2] != b'=' {
            result.push((b1 << 4) | (b2 >> 2));
        }
        if bytes[i + 3] != b'=' {
            result.push((b2 << 6) | b3);
        }
        i += 4;
    }

    Ok(result)
}

/// 跨平台音频播放
fn play_audio_file(path: &PathBuf) -> Result<(), String> {
    let path_str = path.to_str().ok_or("路径无效")?;

    #[cfg(target_os = "windows")]
    {
        let mut ps_cmd = Command::new("powershell");
        ps_cmd.args([
            "-Command",
            &format!(
                "(New-Object Media.SoundPlayer '{}').PlaySync()",
                path_str
            ),
        ]);
        no_window(&mut ps_cmd);
        ps_cmd.output().map_err(|e| format!("播放音频失败: {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("afplay")
            .arg(path_str)
            .output()
            .map_err(|e| format!("播放音频失败: {}", e))?;
    }

    #[cfg(target_os = "linux")]
    {
        // 尝试 ffplay，然后 aplay
        let played = Command::new("ffplay")
            .args(["-nodisp", "-autoexit", path_str])
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false);
        if !played {
            Command::new("aplay")
                .arg(path_str)
                .output()
                .map_err(|e| format!("播放音频失败: {}", e))?;
        }
    }

    Ok(())
}
