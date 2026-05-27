use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::Manager;

// ─── 数据结构 ───────────────────────────────────────────────

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub theme: String,               // "dark" | "light"
    pub language: String,            // "zh-CN" | "en"
    pub api_port: u16,               // 默认 8080
    pub models_dir: String,          // 模型文件目录
    pub backends_dir: String,        // llama.cpp 后端目录
    pub default_context_size: u32,   // 默认上下文长度
    pub default_threads: u32,        // 默认线程数
    pub watchdog_enabled: bool,      // Watchdog 开关
    pub watchdog_delay: u32,         // Watchdog 重启延迟（秒）
    #[serde(default = "default_host")]
    pub default_host: String,
    #[serde(default = "default_timeout")] // 默认请求超时（秒）
    pub chat_timeout: u32,
    #[serde(default)]
    pub enable_telemetry: bool,
    // 展示开关
    #[serde(default = "default_true")]
    pub show_thinking: bool,
    #[serde(default)]
    pub expand_thinking: bool,
    #[serde(default)]
    pub show_raw_output: bool,
    #[serde(default)]
    pub show_verbose_logs: bool,
    // 开发者开关
    #[serde(default)]
    pub cpu_moe: bool,
    #[serde(default)]
    pub verbose: bool,
    #[serde(default)]
    pub embeddings: bool,
    #[serde(default)]
    pub cont_batching: bool,
}

fn default_host() -> String {
    "127.0.0.1".to_string()
}

fn default_timeout() -> u32 {
    120
}

fn default_true() -> bool {
    true
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            theme: "dark".to_string(),
            language: "zh-CN".to_string(),
            api_port: 8080,
            models_dir: String::new(),
            backends_dir: String::new(),
            default_context_size: 4096,
            default_threads: 4,
            watchdog_enabled: false,
            watchdog_delay: 30,
            default_host: default_host(),
            chat_timeout: default_timeout(),
            enable_telemetry: false,
            show_thinking: true,
            expand_thinking: false,
            show_raw_output: false,
            show_verbose_logs: false,
            cpu_moe: false,
            verbose: false,
            embeddings: false,
            cont_batching: false,
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct ModelProfile {
    pub name: String,               // 配置名称（用户可读）
    pub model_path: String,
    pub backend_path: String,       // 运行库可执行文件路径
    pub host: String,               // 绑定地址
    pub port: u16,                  // 端口
    pub gpu_layers: i32,            // -1 表示全部
    pub context_size: u32,
    pub threads: u32,
    pub threads_batch: u32,         // -tb 批处理线程数
    pub batch_size: u32,
    pub ubatch_size: u32,           // -ub 微批处理大小
    pub parallel: u32,              // --parallel 并发数
    pub flash_attention: bool,
    pub mmap: bool,
    pub mlock: bool,                // --mlock
    pub continuous_batching: bool,   // 连续批处理
    pub cache_type_k: String,       // --cache-type-k
    pub cache_type_v: String,       // --cache-type-v
    pub split_mode: String,         // "layer" | "row" | "none"
    pub tensor_split: String,       // 如 "1,1" 或 "3,1"
    pub main_gpu: i32,
    pub temperature: f32,           // --temp
    pub top_k: u32,                 // --top-k
    pub top_p: f32,                 // --top-p
    pub min_p: f32,                 // --min-p
    pub repeat_penalty: f32,        // --repeat-penalty
    pub seed: i32,                  // --seed (-1=随机)
    pub mtp_enabled: bool,          // MTP 推测解码开关
    pub mtp_draft_n_max: u32,       // --spec-draft-n-max
    pub no_warmup: bool,            // --no-warmup
    pub no_mmap: bool,              // --no-mmap
    pub embeddings: bool,           // --embeddings
    pub metrics: bool,              // --metrics
    pub slots: bool,                // --slots
    pub keep: i32,                  // --keep
    pub n_predict: i32,             // --n-predict
    pub chat_template: Option<String>, // --chat-template
    pub enable_thinking: bool,      // 思维模式
    pub jinja: bool,                // --jinja
    pub multimodal_enabled: bool,   // 多模态开关
    pub mmproj_path: Option<String>, // mmproj 文件路径
    pub custom_args: Vec<String>,   // 自定义额外参数
    pub extra_args: String,         // 额外命令行参数（空格分隔）
}

impl Default for ModelProfile {
    fn default() -> Self {
        Self {
            name: String::new(),
            model_path: String::new(),
            backend_path: String::new(),
            host: "127.0.0.1".to_string(),
            port: 8080,
            gpu_layers: -1,
            context_size: 4096,
            threads: 8,
            threads_batch: 0,
            batch_size: 512,
            ubatch_size: 512,
            parallel: 1,
            flash_attention: true,
            mmap: true,
            mlock: false,
            continuous_batching: false,
            cache_type_k: "f16".to_string(),
            cache_type_v: "f16".to_string(),
            split_mode: "layer".to_string(),
            tensor_split: String::new(),
            main_gpu: 0,
            temperature: 0.7,
            top_k: 40,
            top_p: 0.95,
            min_p: 0.05,
            repeat_penalty: 1.1,
            seed: -1,
            mtp_enabled: false,
            mtp_draft_n_max: 2,
            no_warmup: false,
            no_mmap: false,
            embeddings: false,
            metrics: false,
            slots: false,
            keep: 0,
            n_predict: -1,
            chat_template: None,
            enable_thinking: false,
            jinja: false,
            multimodal_enabled: false,
            mmproj_path: None,
            custom_args: vec![],
            extra_args: String::new(),
        }
    }
}

// ─── 内部辅助函数 ───────────────────────────────────────────

/// 获取应用数据目录，若不存在则创建
fn get_data_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("无法获取应用数据目录: {}", e))?;
    if !data_dir.exists() {
        fs::create_dir_all(&data_dir)
            .map_err(|e| format!("无法创建应用数据目录: {}", e))?;
    }
    Ok(data_dir)
}

/// settings.json 路径
fn settings_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(get_data_dir(app)?.join("settings.json"))
}

/// profiles.json 路径
fn profiles_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(get_data_dir(app)?.join("profiles.json"))
}

/// 读取所有 ModelProfile
fn get_all_profiles_internal(app: &tauri::AppHandle) -> Result<Vec<ModelProfile>, String> {
    let path = profiles_path(app)?;
    if !path.exists() {
        return Ok(vec![]);
    }
    let content = fs::read_to_string(&path).map_err(|e| format!("读取 profiles 失败: {}", e))?;
    let profiles: Vec<ModelProfile> =
        serde_json::from_str(&content).map_err(|e| format!("解析 profiles 失败: {}", e))?;
    Ok(profiles)
}

// ─── Tauri 命令 ─────────────────────────────────────────────

#[tauri::command]
pub fn get_settings(app: tauri::AppHandle) -> Result<AppSettings, String> {
    let path = settings_path(&app)?;
    if !path.exists() {
        return Ok(AppSettings::default());
    }
    let content =
        fs::read_to_string(&path).map_err(|e| format!("读取 settings 失败: {}", e))?;
    let settings: AppSettings =
        serde_json::from_str(&content).map_err(|e| format!("解析 settings 失败: {}", e))?;
    Ok(settings)
}

#[tauri::command]
pub fn save_settings(app: tauri::AppHandle, settings: AppSettings) -> Result<(), String> {
    let path = settings_path(&app)?;
    let content =
        serde_json::to_string_pretty(&settings).map_err(|e| format!("序列化 settings 失败: {}", e))?;
    fs::write(&path, content).map_err(|e| format!("写入 settings 失败: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn get_model_profile(
    app: tauri::AppHandle,
    model_path: String,
) -> Result<Option<ModelProfile>, String> {
    let profiles = get_all_profiles_internal(&app)?;
    Ok(profiles.into_iter().find(|p| p.model_path == model_path))
}

#[tauri::command]
pub fn save_model_profile(app: tauri::AppHandle, profile: ModelProfile) -> Result<(), String> {
    let path = profiles_path(&app)?;
    let mut profiles = get_all_profiles_internal(&app)?;

    // 更新已有 profile 或添加新 profile
    if let Some(existing) = profiles.iter_mut().find(|p| p.model_path == profile.model_path) {
        *existing = profile;
    } else {
        profiles.push(profile);
    }

    let content = serde_json::to_string_pretty(&profiles)
        .map_err(|e| format!("序列化 profiles 失败: {}", e))?;
    fs::write(&path, content).map_err(|e| format!("写入 profiles 失败: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn get_all_profiles(app: tauri::AppHandle) -> Result<Vec<ModelProfile>, String> {
    get_all_profiles_internal(&app)
}

#[tauri::command]
pub fn reset_settings(app: tauri::AppHandle) -> Result<(), String> {
    let settings_file = settings_path(&app)?;
    let profiles_file = profiles_path(&app)?;

    // 写入默认 settings
    let default_settings = AppSettings::default();
    let content = serde_json::to_string_pretty(&default_settings)
        .map_err(|e| format!("序列化默认 settings 失败: {}", e))?;
    fs::write(&settings_file, content)
        .map_err(|e| format!("写入默认 settings 失败: {}", e))?;

    // 清空 profiles
    if profiles_file.exists() {
        fs::write(&profiles_file, "[]")
            .map_err(|e| format!("清空 profiles 失败: {}", e))?;
    }

    Ok(())
}
