use serde::{Deserialize, Serialize};
use crate::services::server_process::{
    attach_running_server, check_backend_version, detect_running_server, get_backend_info,
    get_log_lines, get_status, start_process, stop_process, BackendInfo, ServerConfig,
    ServerState, ServerStatus,
};
use crate::services::watchdog;
use tauri::{Manager, State};

// ---------------------------------------------------------------------------
// Tauri commands
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn start_server(
    app: tauri::AppHandle,
    state: State<'_, ServerState>,
    config: ServerConfig,
) -> Result<ServerStatus, String> {
    start_process(&app, &state, &config).await
}

#[tauri::command]
pub async fn stop_server(
    app: tauri::AppHandle,
    state: State<'_, ServerState>,
) -> Result<(), String> {
    // Disable watchdog auto-restart when user explicitly stops
    watchdog::set_watchdog_enabled(&state, false);

    // Clear last_config so watchdog won't try to restart
    if let Ok(mut guard) = state.last_config.lock() {
        *guard = None;
    }

    stop_process(&app, &state).await
}

#[tauri::command]
pub async fn restart_server(
    app: tauri::AppHandle,
    state: State<'_, ServerState>,
    config: ServerConfig,
) -> Result<ServerStatus, String> {
    // Stop existing server if running
    let current_status = get_status(&state);
    if current_status.running {
        stop_process(&app, &state).await?;
        // Brief delay to ensure port is freed
        tokio::time::sleep(std::time::Duration::from_millis(500)).await;
    }

    // Start with new config
    start_process(&app, &state, &config).await
}

#[tauri::command]
pub fn get_server_status(state: State<'_, ServerState>) -> ServerStatus {
    get_status(&state)
}

#[tauri::command]
pub async fn get_available_backends(
    app: tauri::AppHandle,
    _state: State<'_, ServerState>,
) -> Result<Vec<BackendInfo>, String> {
    let mut results = Vec::new();
    let mut found_paths: std::collections::HashSet<String> = std::collections::HashSet::new();

    let search_dirs = get_backend_search_dirs(&app);

    // 1. Search for backends with specific exe names (legacy / renamed installations)
    let named_backends = [
        ("CUDA (llama.cpp)", "llama-server-cuda.exe"),
        ("Vulkan (llama.cpp)", "llama-server-vulkan.exe"),
        ("ROCm (llama.cpp)", "llama-server-rocm.exe"),
        ("Official (llama.cpp)", "llama-server.exe"),
    ];

    for (name, exe_name) in &named_backends {
        let mut found = false;
        for dir in &search_dirs {
            if let Some(path) = find_exe_recursive(std::path::Path::new(dir), exe_name, 1) {
                if found_paths.insert(path.clone()) {
                    let info = get_backend_info(name, &path).await;
                    results.push(info);
                }
                found = true;
                break;
            }
        }
        if !found {
            results.push(BackendInfo {
                name: name.to_string(),
                path: exe_name.to_string(),
                version: None,
                exists: false,
            });
        }
    }

    // 2. Scan backendsDir subdirectories for generic llama-server.exe
    //    (downloaded releases where exe name doesn't include build type)
    if let Ok(settings) = crate::commands::config::get_settings(app.clone()) {
        if !settings.backends_dir.is_empty() {
            let backends_path = std::path::Path::new(&settings.backends_dir);
            if backends_path.exists() {
                if let Ok(entries) = std::fs::read_dir(backends_path) {
                    for entry in entries.flatten() {
                        let sub_dir = entry.path();
                        if !sub_dir.is_dir() {
                            continue;
                        }
                        let exe_path = sub_dir.join("llama-server.exe");
                        let path_str = exe_path.to_string_lossy().to_string();
                        if exe_path.exists() && !found_paths.contains(&path_str) {
                            let dir_name = sub_dir
                                .file_name()
                                .and_then(|n| n.to_str())
                                .unwrap_or("unknown");
                            let name = classify_backend_dir(dir_name);
                            found_paths.insert(path_str.clone());
                            let info = get_backend_info(&name, &path_str).await;
                            results.push(info);
                        }
                    }
                }
            }
        }
    }

    Ok(results)
}

#[tauri::command]
pub async fn check_backend_version_cmd(path: String) -> Option<String> {
    check_backend_version(path).await
}

#[tauri::command]
pub fn get_server_logs(state: State<'_, ServerState>, n: Option<usize>) -> Vec<String> {
    let count = n.unwrap_or(100);
    get_log_lines(&state, count)
}

#[tauri::command]
pub fn set_watchdog(
    state: State<'_, ServerState>,
    enabled: bool,
) -> bool {
    watchdog::set_watchdog_enabled(&state, enabled);
    enabled
}

#[tauri::command]
pub fn get_watchdog_status(state: State<'_, ServerState>) -> bool {
    watchdog::is_watchdog_enabled(&state)
}

#[tauri::command]
pub fn is_server_running(state: State<'_, ServerState>) -> bool {
    use crate::services::server_process::is_process_alive;
    is_process_alive(&state)
}

#[tauri::command]
pub async fn detect_running_server_cmd(
    app: tauri::AppHandle,
    state: State<'_, ServerState>,
    port: u16,
) -> Result<Option<ServerStatus>, String> {
    if let Some(detected) = detect_running_server(port).await? {
        let attached = attach_running_server(&app, &state, detected)?;
        Ok(Some(attached))
    } else {
        Ok(None)
    }
}

/// Download a backend (placeholder - detailed logic in Task 5)
#[tauri::command]
pub async fn download_backend(url: String, target_dir: String) -> Result<String, String> {
    // Placeholder implementation
    Ok(format!(
        "Download backend placeholder: url={}, target_dir={}",
        url, target_dir
    ))
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/// Get directories where backends might be located
fn get_backend_search_dirs(app: &tauri::AppHandle) -> Vec<String> {
    let mut dirs = Vec::new();

    // User's configured backends directory (highest priority)
    if let Ok(settings) = crate::commands::config::get_settings(app.clone()) {
        if !settings.backends_dir.is_empty() {
            dirs.push(settings.backends_dir);
        }
    }

    // App resource directory
    if let Ok(res_dir) = app.path().resource_dir() {
        dirs.push(res_dir.to_string_lossy().to_string());
    }

    // App local data directory
    if let Ok(data_dir) = app.path().app_local_data_dir() {
        dirs.push(data_dir.to_string_lossy().to_string());

        // Also check a "backends" subdirectory
        let backends_dir = data_dir.join("backends");
        dirs.push(backends_dir.to_string_lossy().to_string());
    }

    // Current executable directory
    if let Ok(exe) = std::env::current_exe() {
        if let Some(parent) = exe.parent() {
            dirs.push(parent.to_string_lossy().to_string());
        }
    }

    // Platform-appropriate default search locations
    // (These are common installation paths for llama.cpp backends)
    #[cfg(target_os = "windows")]
    {
        if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
            dirs.push(format!("{local_app_data}\\Programs\\llama.cpp"));
        }
        dirs.push("C:\\llama.cpp\\build\\bin".to_string());
        dirs.push("C:\\llama.cpp\\build\\Release".to_string());
    }
    #[cfg(target_os = "linux")]
    {
        dirs.push(format!("{}/.local/share/llama.cpp", dirs::home_dir().map(|h| h.display().to_string()).unwrap_or_default()));
        dirs.push("/usr/local/share/llama.cpp".to_string());
        dirs.push("/usr/share/llama.cpp".to_string());
    }
    #[cfg(target_os = "macos")]
    {
        dirs.push(format!("{}/Applications/llama.cpp", dirs::home_dir().map(|h| h.display().to_string()).unwrap_or_default()));
    }

    dirs
}

/// Search for an executable in a directory and its immediate subdirectories
fn find_exe_recursive(dir: &std::path::Path, exe_name: &str, max_depth: usize) -> Option<String> {
    if !dir.exists() {
        return None;
    }

    // Check directly in dir
    let direct = dir.join(exe_name);
    if direct.exists() {
        return Some(direct.to_string_lossy().to_string());
    }

    if max_depth == 0 {
        return None;
    }

    // Check subdirectories
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            let sub = entry.path();
            if sub.is_dir() {
                if let Some(path) = find_exe_recursive(&sub, exe_name, max_depth - 1) {
                    return Some(path);
                }
            }
        }
    }

    None
}

/// Classify a backend based on its directory name
fn classify_backend_dir(dir_name: &str) -> String {
    let lower = dir_name.to_lowercase();
    if lower.contains("cuda") {
        "CUDA (llama.cpp)".to_string()
    } else if lower.contains("vulkan") {
        "Vulkan (llama.cpp)".to_string()
    } else if lower.contains("rocm") {
        "ROCm (llama.cpp)".to_string()
    } else {
        "Official (llama.cpp)".to_string()
    }
}

// ---------------------------------------------------------------------------
// Running model info
// ---------------------------------------------------------------------------

/// 从 llama-server /props 和 /v1/models 端点获取的运行时模型信息
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunningModelInfo {
    pub model: String,
    pub file_path: String,
    pub context_size: Option<u64>,
    pub training_context: Option<u64>,
    pub model_size: Option<String>,
    pub parameters: Option<String>,
    pub embedding_size: Option<u64>,
    pub vocabulary_size: Option<u64>,
    pub vocabulary_type: Option<String>,
    pub parallel_slots: Option<u32>,
    pub build_info: Option<String>,
}

/// 获取当前 llama-server 加载的模型详细信息（通过 /props 和 /v1/models API）
#[tauri::command]
pub async fn get_running_model_info(
    state: State<'_, ServerState>,
    host: String,
    port: u16,
) -> Result<RunningModelInfo, String> {
    let effective_host = if host == "0.0.0.0" {
        "127.0.0.1".to_string()
    } else {
        host.clone()
    };

    let base = format!("http://{}:{}", effective_host, port);
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(5))
        .build()
        .map_err(|e| format!("创建 HTTP 客户端失败: {}", e))?;

    // 请求 /v1/models（主要数据源）
    let v1_url = format!("{}/v1/models", base);
    let v1_val: Option<serde_json::Value> = match client.get(&v1_url).send().await {
        Ok(resp) if resp.status().is_success() => resp.json::<serde_json::Value>().await.ok(),
        _ => None,
    };

    let first_model = v1_val
        .as_ref()
        .and_then(|v| v.get("data"))
        .and_then(|d| d.as_array())
        .and_then(|arr| arr.first());

    // 尝试请求 /props（补充数据，失败不阻断）
    let props_url = format!("{}/props", base);
    let props: Option<serde_json::Value> = match client.get(&props_url).send().await {
        Ok(resp) if resp.status().is_success() => resp.json::<serde_json::Value>().await.ok(),
        _ => None,
    };

    let dgs = props.as_ref().and_then(|p| p.get("default_generation_settings"));

    // 获取 last_config 用于 API 失败时回退
    let last_config = state.last_config.lock().ok().and_then(|g| g.clone());

    // 模型路径：优先从 /props 的 model 字段获取（完整路径），其次从 /v1/models 的 id，最后从 last_config 回退
    let model_path = dgs
        .and_then(|d| d.get("model"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
        .or_else(|| {
            first_model
                .and_then(|m| m.get("id"))
                .and_then(|v| v.as_str())
                .map(|s| s.to_string())
        })
        .or_else(|| last_config.as_ref().map(|c| c.model_path.clone()))
        .unwrap_or_default();

    let model_filename = std::path::Path::new(&model_path)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or(&model_path)
        .to_string();

    // n_ctx：优先从 /v1/models meta，其次从 /props，最后从 last_config 回退
    let context_size = first_model
        .and_then(|m| m.get("meta"))
        .and_then(|meta| meta.get("n_ctx"))
        .and_then(|v| v.as_u64())
        .or_else(|| dgs.and_then(|d| d.get("n_ctx")).and_then(|v| v.as_u64()))
        .or_else(|| last_config.as_ref().map(|c| c.context_size as u64));

    // total_slots：优先从 /props 获取，其次从 last_config 的 custom_args 回退
    let parallel_slots = props
        .as_ref()
        .and_then(|p| p.get("total_slots"))
        .and_then(|v| v.as_u64())
        .map(|v| v as u32)
        .or_else(|| {
            last_config.as_ref().and_then(|c| {
                let mut iter = c.custom_args.iter().peekable();
                while let Some(arg) = iter.next() {
                    if arg == "--parallel" || arg == "-np" {
                        if let Some(next) = iter.peek() {
                            if let Ok(n) = next.parse::<u32>() {
                                return Some(n);
                            }
                        }
                    }
                }
                Some(1)
            })
        });

    // build_info
    let build_info = props
        .as_ref()
        .and_then(|p| p.get("build_info"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    // 从模型文件大小获取 model_size（确保路径存在且为文件）
    let model_size = if !model_path.is_empty() {
        let path = std::path::Path::new(&model_path);
        if path.exists() && path.is_file() {
            std::fs::metadata(path)
                .ok()
                .map(|m| format_model_size(m.len()))
        } else {
            None
        }
    } else {
        None
    };

    // 从文件名推断参数量
    let parameters = infer_parameters_from_name(&model_filename);

    // 从 /v1/models meta 获取训练上下文、嵌入维度、词表
    let meta = first_model.and_then(|m| m.get("meta"));

    let training_context = meta
        .and_then(|m| m.get("n_ctx_train"))
        .and_then(|v| v.as_u64());

    let embedding_size = meta
        .and_then(|m| m.get("n_embd"))
        .and_then(|v| v.as_u64());

    let vocabulary_size = meta
        .and_then(|m| m.get("n_vocab"))
        .and_then(|v| v.as_u64());

    let vocabulary_type = meta
        .and_then(|m| m.get("tokenizer.ggml.model"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    Ok(RunningModelInfo {
        model: model_filename,
        file_path: model_path,
        context_size,
        training_context,
        model_size,
        parameters,
        embedding_size,
        vocabulary_size,
        vocabulary_type,
        parallel_slots,
        build_info,
    })
}

fn format_model_size(bytes: u64) -> String {
    const GB: u64 = 1024 * 1024 * 1024;
    const MB: u64 = 1024 * 1024;
    const KB: u64 = 1024;
    if bytes >= GB {
        format!("{:.1} GB", bytes as f64 / GB as f64)
    } else if bytes >= MB {
        format!("{:.1} MB", bytes as f64 / MB as f64)
    } else if bytes >= KB {
        format!("{:.1} KB", bytes as f64 / KB as f64)
    } else {
        format!("{} B", bytes)
    }
}

fn infer_parameters_from_name(filename: &str) -> Option<String> {
    let lower = filename.to_lowercase();
    for part in lower.split(|c: char| !c.is_alphanumeric()) {
        if part.ends_with('b') && part.len() > 1 {
            let num_part = &part[..part.len() - 1];
            if num_part.chars().all(|c| c.is_ascii_digit() || c == '.')
                && num_part.chars().any(|c| c.is_ascii_digit())
            {
                return Some(part.to_uppercase());
            }
        }
    }
    None
}
