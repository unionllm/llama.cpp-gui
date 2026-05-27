use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;
use tauri::{Emitter, State};
use tokio::sync::Mutex;

// ── Data Structures ──────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackendBranch {
    pub id: String,
    pub name: String,
    pub description: String,
    pub features: Vec<String>,
    pub github_repo: String,
    pub supports_mtp: bool,
    pub installed_version: Option<String>,
    pub latest_version: Option<String>,
    pub install_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EnvironmentStatus {
    pub has_nvidia_gpu: bool,
    pub nvidia_driver_version: Option<String>,
    pub cuda_available: bool,
    pub llama_cpp_found: bool,
    pub llama_cpp_path: Option<String>,
    pub llama_cpp_version: Option<String>,
    pub recommended_backend: String, // "cuda" | "vulkan" | "cpu"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GithubRelease {
    pub tag_name: String,
    pub name: String,
    pub published_at: String,
    pub assets: Vec<GithubAsset>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GithubAsset {
    pub name: String,
    pub size: u64,
    pub browser_download_url: String,
}

// ── Download Cancel State ────────────────────────────────────────

pub struct BackendDownloadState {
    /// key: url, value: cancel sender
    pub cancellers: Arc<Mutex<HashMap<String, tokio::sync::watch::Sender<bool>>>>,
}

impl BackendDownloadState {
    pub fn new() -> Self {
        Self {
            cancellers: Arc::new(Mutex::new(HashMap::new())),
        }
    }
}

// ── check_environment ─────────────────────────────────────────────

#[tauri::command]
pub async fn check_environment(backends_dir: String) -> Result<EnvironmentStatus, String> {
    // 1. Detect NVIDIA GPU & driver
    let (has_nvidia, nvidia_driver_version, cuda_available) = detect_nvidia().await;

    // 2. Search for llama-server in backends_dir
    let (llama_cpp_found, llama_cpp_path, llama_cpp_version) =
        find_llama_cpp(&backends_dir).await;

    // 3. Determine recommended backend
    let recommended_backend = if has_nvidia && cuda_available {
        "cuda".to_string()
    } else if has_nvidia {
        "vulkan".to_string()
    } else {
        "cpu".to_string()
    };

    Ok(EnvironmentStatus {
        has_nvidia_gpu: has_nvidia,
        nvidia_driver_version,
        cuda_available,
        llama_cpp_found,
        llama_cpp_path,
        llama_cpp_version,
        recommended_backend,
    })
}

async fn detect_nvidia() -> (bool, Option<String>, bool) {
    let mut cmd = tokio::process::Command::new("nvidia-smi");
    cmd.args([
        "--query-gpu",
        "driver_version",
        "--format",
        "csv,noheader",
    ]);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW

    match cmd.output().await {
        Ok(output) if output.status.success() => {
            let stdout = String::from_utf8_lossy(&output.stdout);
            let driver_version = stdout.lines().next().map(|l| l.trim().to_string());

            // Check CUDA via nvidia-smi
            let cuda_available = check_cuda_available().await;
            (true, driver_version, cuda_available)
        }
        _ => (false, None, false),
    }
}

async fn check_cuda_available() -> bool {
    // Try running nvidia-smi with CUDA version query
    let mut cmd = tokio::process::Command::new("nvidia-smi");
    cmd.args(["--query-gpu=cuda_version", "--format=csv,noheader"]);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(0x08000000);

    match cmd.output().await {
        Ok(output) if output.status.success() => {
            let stdout = String::from_utf8_lossy(&output.stdout);
            let version = stdout.lines().next().map(|l| l.trim().to_string());
            version.is_some() && !version.as_deref().unwrap_or("").is_empty()
        }
        _ => false,
    }
}

async fn find_llama_cpp(backends_dir: &str) -> (bool, Option<String>, Option<String>) {
    let dir = PathBuf::from(backends_dir);
    if !dir.exists() {
        return (false, None, None);
    }

    // Search for llama-server executables
    let exe_names = ["llama-server.exe", "llama-server-cuda.exe", "llama-server-vulkan.exe", "llama-server"];

    for entry in walk_dir_safe(&dir) {
        if let Some(name) = entry.file_name().and_then(|n| n.to_str()) {
            for exe in &exe_names {
                if name.eq_ignore_ascii_case(exe) {
                    let path = entry.to_string_lossy().to_string();
                    let version = get_llama_version(&path).await;
                    return (true, Some(path), version);
                }
            }
        }
    }

    (false, None, None)
}

fn walk_dir_safe(dir: &PathBuf) -> Vec<std::path::PathBuf> {
    let mut results = Vec::new();
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            results.push(path.clone());
            // Also check one level of subdirectories
            if path.is_dir() {
                if let Ok(sub_entries) = std::fs::read_dir(&path) {
                    for sub_entry in sub_entries.flatten() {
                        results.push(sub_entry.path());
                    }
                }
            }
        }
    }
    results
}

async fn get_llama_version(exe_path: &str) -> Option<String> {
    let mut cmd = tokio::process::Command::new(exe_path);
    cmd.args(["--version"]);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(0x08000000);

    match cmd.output().await {
        Ok(output) => {
            let stdout = String::from_utf8_lossy(&output.stdout);
            // Try to extract version from output
            stdout.lines().next().map(|l| l.trim().to_string())
        }
        Err(_) => None,
    }
}

// ── get_backend_branches ──────────────────────────────────────────

#[tauri::command]
pub async fn get_backend_branches(backends_dir: String) -> Result<Vec<BackendBranch>, String> {
    let mut branches = vec![
        BackendBranch {
            id: "official".into(),
            name: "Official (llama.cpp)".into(),
            description: "标准 llama.cpp 构建，原生支持 MTP 推测解码".into(),
            features: vec!["CUDA".into(), "Vulkan".into(), "CPU".into(), "MTP".into()],
            github_repo: "ggml-org/llama.cpp".into(),
            supports_mtp: true,
            installed_version: None,
            latest_version: None,
            install_path: None,
        },
        BackendBranch {
            id: "mtp".into(),
            name: "MTP (Multi-Token Prediction)".into(),
            description: "MTP 多 Token 预测版，支持 Qwen3 等模型的 --spec-type draft-mtp 推测解码".into(),
            features: vec!["CUDA".into(), "Vulkan".into(), "CPU".into(), "MTP".into(), "Draft Decoding".into()],
            github_repo: "ggml-org/llama.cpp".into(),
            supports_mtp: true,
            installed_version: None,
            latest_version: None,
            install_path: None,
        },
        BackendBranch {
            id: "turboquant".into(),
            name: "TurboQuant (TheTom fork)".into(),
            description: "非对称 KV 缓存量化，支持 200k+ 超长上下文".into(),
            features: vec!["CUDA".into(), "CPU".into(), "KV Quant".into(), "200k+ Context".into()],
            github_repo: "nicoboss/llama.cpp-TurboQuant".into(),
            supports_mtp: false,
            installed_version: None,
            latest_version: None,
            install_path: None,
        },
        BackendBranch {
            id: "beellama".into(),
            name: "BeeLlama (DFlash + TurboQuant)".into(),
            description: "推测解码 + KV 缓存量化，极致推理加速".into(),
            features: vec!["CUDA".into(), "CPU".into(), "Speculative".into(), "KV Quant".into()],
            github_repo: "nicoboss/BeeLlama".into(),
            supports_mtp: false,
            installed_version: None,
            latest_version: None,
            install_path: None,
        },
        BackendBranch {
            id: "atomicchat".into(),
            name: "AtomicChat (TurboQuant + MTP)".into(),
            description: "TurboQuant 量化 + MTP 推测解码组合，兼顾速度与长上下文".into(),
            features: vec!["CUDA".into(), "CPU".into(), "MTP".into(), "KV Quant".into()],
            github_repo: "nicoboss/AtomicChat".into(),
            supports_mtp: true,
            installed_version: None,
            latest_version: None,
            install_path: None,
        },
    ];

    // Scan backends_dir sub-directories and match to branches
    let dir = PathBuf::from(&backends_dir);
    if dir.exists() {
        if let Ok(entries) = std::fs::read_dir(&dir) {
            for entry in entries.flatten() {
                let sub_dir = entry.path();
                if !sub_dir.is_dir() {
                    continue;
                }
                let dir_name = sub_dir
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or("")
                    .to_lowercase();

                // Find llama-server executable in this directory (one level deep)
                let exe_path = find_exe_in_dir(&sub_dir);
                let exe_path = match exe_path {
                    Some(p) => p,
                    None => continue, // No executable found, skip
                };

                let version = get_llama_version(&exe_path).await;

                // Match directory name to branch
                let branch_id = if dir_name.contains("mtp") {
                    "mtp"
                } else if dir_name.contains("turboquant") || dir_name.contains("turbo") {
                    "turboquant"
                } else if dir_name.contains("atomic") {
                    "atomicchat"
                } else if dir_name.contains("bee") {
                    "beellama"
                } else {
                    "official"
                };

                // Update the matching branch
                if let Some(branch) = branches.iter_mut().find(|b| b.id == branch_id) {
                    branch.installed_version = version;
                    branch.install_path = Some(sub_dir.to_string_lossy().to_string());
                }
            }
        }
    }

    Ok(branches)
}

/// Find a llama-server executable inside a directory (checks direct children + one level of sub-dirs)
fn find_exe_in_dir(dir: &PathBuf) -> Option<String> {
    let exe_names = [
        "llama-server.exe",
        "llama-server-cuda.exe",
        "llama-server-vulkan.exe",
        "llama-server",
    ];

    // Check direct children
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                for exe in &exe_names {
                    if name.eq_ignore_ascii_case(exe) {
                        return Some(path.to_string_lossy().to_string());
                    }
                }
            }
            // Check one level of subdirectories
            if path.is_dir() {
                if let Ok(sub_entries) = std::fs::read_dir(&path) {
                    for sub_entry in sub_entries.flatten() {
                        let sub_path = sub_entry.path();
                        if let Some(name) = sub_path.file_name().and_then(|n| n.to_str()) {
                            for exe in &exe_names {
                                if name.eq_ignore_ascii_case(exe) {
                                    return Some(sub_path.to_string_lossy().to_string());
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    None
}

// ── get_branch_release ─────────────────────────────────────────────

#[tauri::command]
pub async fn get_branch_release(github_repo: String) -> Result<GithubRelease, String> {
    let client = reqwest::Client::new();
    let url = format!(
        "https://api.github.com/repos/{}/releases/latest",
        github_repo
    );
    let response = client
        .get(&url)
        .header("User-Agent", "UnioLLM/0.1.0")
        .send()
        .await
        .map_err(|e| format!("请求 GitHub API 失败: {}", e))?;

    if !response.status().is_success() {
        let status = response.status();
        let body = response.text().await.unwrap_or_default();
        let api_msg = serde_json::from_str::<serde_json::Value>(&body)
            .ok()
            .and_then(|v| v["message"].as_str().map(|s| s.to_string()));
        return Err(format!(
            "GitHub API 返回错误状态: {}{}",
            status,
            api_msg.map(|m| format!(" — {}", m)).unwrap_or_default()
        ));
    }

    let json: serde_json::Value = response
        .json()
        .await
        .map_err(|e| format!("解析 GitHub 响应失败: {}", e))?;

    let tag_name = json["tag_name"].as_str().unwrap_or("unknown").to_string();
    let name = json["name"].as_str().unwrap_or("").to_string();
    let published_at = json["published_at"].as_str().unwrap_or("").to_string();

    let assets_array = json["assets"].as_array().ok_or("Assets 格式异常")?;

    let mut assets = Vec::new();
    for asset in assets_array {
        let asset_name = asset["name"].as_str().unwrap_or("").to_string();
        let size = asset["size"].as_u64().unwrap_or(0);
        let url = asset["browser_download_url"]
            .as_str()
            .unwrap_or("")
            .to_string();

        // Filter for Windows-related assets
        let name_lower = asset_name.to_lowercase();
        if name_lower.contains("win") || name_lower.contains("windows") {
            assets.push(GithubAsset {
                name: asset_name,
                size,
                browser_download_url: url,
            });
        }
    }

    Ok(GithubRelease {
        tag_name,
        name,
        published_at,
        assets,
    })
}

// ── get_latest_llama_release ──────────────────────────────────────

#[tauri::command]
pub async fn get_latest_llama_release() -> Result<GithubRelease, String> {
    let client = reqwest::Client::new();
    let response = client
        .get("https://api.github.com/repos/ggml-org/llama.cpp/releases/latest")
        .header("User-Agent", "UnioLLM/0.1.0")
        .send()
        .await
        .map_err(|e| format!("请求 GitHub API 失败: {}", e))?;

    if !response.status().is_success() {
        let status = response.status();
        // Try to get error message from response body
        let body = response.text().await.unwrap_or_default();
        let api_msg = serde_json::from_str::<serde_json::Value>(&body)
            .ok()
            .and_then(|v| v["message"].as_str().map(|s| s.to_string()));
        return Err(format!(
            "GitHub API 返回错误状态: {}{}" ,
            status,
            api_msg.map(|m| format!(" — {}", m)).unwrap_or_default()
        ));
    }

    let json: serde_json::Value = response
        .json()
        .await
        .map_err(|e| format!("解析 GitHub 响应失败: {}", e))?;

    let tag_name = json["tag_name"].as_str().unwrap_or("unknown").to_string();
    let name = json["name"].as_str().unwrap_or("").to_string();
    let published_at = json["published_at"].as_str().unwrap_or("").to_string();

    let assets_array = json["assets"].as_array().ok_or("Assets 格式异常")?;

    let mut assets = Vec::new();
    for asset in assets_array {
        let asset_name = asset["name"].as_str().unwrap_or("").to_string();
        let size = asset["size"].as_u64().unwrap_or(0);
        let url = asset["browser_download_url"]
            .as_str()
            .unwrap_or("")
            .to_string();

        // Filter for Windows-related assets
        let name_lower = asset_name.to_lowercase();
        if name_lower.contains("win") || name_lower.contains("windows") {
            assets.push(GithubAsset {
                name: asset_name,
                size,
                browser_download_url: url,
            });
        }
    }

    Ok(GithubRelease {
        tag_name,
        name,
        published_at,
        assets,
    })
}

// ── download_llama_cpp ────────────────────────────────────────────

#[tauri::command]
pub async fn download_llama_cpp(
    url: String,
    target_dir: String,
    extract_dir: Option<String>, // 新增：指定解压目标目录（cudart 等库使用）
    app: tauri::AppHandle,
    state: State<'_, BackendDownloadState>,
) -> Result<String, String> {
    // Register cancel signal
    let (cancel_tx, mut cancel_rx) = tokio::sync::watch::channel(false);
    {
        let mut cancellers = state.cancellers.lock().await;
        cancellers.insert(url.clone(), cancel_tx);
    }
    let result = download_llama_cpp_inner(url.clone(), target_dir, extract_dir, app, &mut cancel_rx).await;
    // Cleanup cancel sender
    {
        let mut cancellers = state.cancellers.lock().await;
        cancellers.remove(&url);
    }
    result
}

async fn download_llama_cpp_inner(
    url: String,
    target_dir: String,
    extract_dir: Option<String>,
    app: tauri::AppHandle,
    cancel_rx: &mut tokio::sync::watch::Receiver<bool>,
) -> Result<String, String> {
    let target_path = PathBuf::from(&target_dir);

    // Create target directory
    std::fs::create_dir_all(&target_path)
        .map_err(|e| format!("创建目录失败: {}", e))?;

    // Determine filename from URL
    let filename = url
        .rsplit('/')
        .next()
        .unwrap_or("llama-cpp.zip")
        .to_string();

    let zip_path = target_path.join(&filename);

    // Check if partial file exists for resume
    let existing_bytes = if zip_path.exists() {
        std::fs::metadata(&zip_path)
            .map(|m| m.len())
            .unwrap_or(0)
    } else {
        0
    };

    // Build request with Range header for resume
    let client = reqwest::Client::new();
    let mut request = client
        .get(&url)
        .header("User-Agent", "UnioLLM/0.1.0");

    if existing_bytes > 0 {
        request = request.header("Range", format!("bytes={}-", existing_bytes));
    }

    let response = request
        .send()
        .await
        .map_err(|e| format!("下载请求失败: {}", e))?;

    let status = response.status();

    // Handle 416: file already fully downloaded, skip to extraction
    if status == reqwest::StatusCode::RANGE_NOT_SATISFIABLE {
        drop(response);
        // zip file already exists and is complete, jump to extraction
        if zip_path.exists() {
            if filename.to_lowercase().ends_with(".zip") {
                let final_extract_dir = if let Some(ref ed) = extract_dir {
                    PathBuf::from(ed)
                } else {
                    target_path.clone()
                };
                extract_zip(&zip_path, &final_extract_dir)?;
                let _ = std::fs::remove_file(&zip_path);
                return Ok(final_extract_dir.to_string_lossy().to_string());
            } else {
                return Ok(zip_path.to_string_lossy().to_string());
            }
        }
        // File doesn't exist despite 416 (shouldn't happen), restart fresh
        let response = client
            .get(&url)
            .header("User-Agent", "UnioLLM/0.1.0")
            .send()
            .await
            .map_err(|e| format!("重新下载请求失败: {}", e))?;
        if !response.status().is_success() {
            return Err(format!("下载失败，状态码: {}", response.status()));
        }
        let total = response.content_length().unwrap_or(0);
        let mut file = tokio::fs::File::create(&zip_path)
            .await
            .map_err(|e| format!("创建文件失败: {}", e))?;
        let mut stream = response.bytes_stream();
        let mut downloaded: u64 = 0;
        while let Some(chunk_result) = stream.next().await {
            // Check cancel signal
            if *cancel_rx.borrow() {
                tokio::io::AsyncWriteExt::flush(&mut file).await.ok();
                return Err("下载已取消".to_string());
            }
            let chunk = chunk_result.map_err(|e| format!("读取数据失败: {}", e))?;
            tokio::io::AsyncWriteExt::write_all(&mut file, &chunk).await
                .map_err(|e| format!("写入文件失败: {}", e))?;
            downloaded += chunk.len() as u64;
            let progress = if total > 0 { (downloaded as f64 / total as f64) * 100.0 } else { 0.0 };
            let _ = app.emit("llama-download-progress", serde_json::json!({
                "url": url, "downloaded_bytes": downloaded, "total_bytes": total, "progress_percent": progress,
            }));
        }
        tokio::io::AsyncWriteExt::flush(&mut file).await
            .map_err(|e| format!("刷新文件失败: {}", e))?;
        if filename.to_lowercase().ends_with(".zip") {
            let final_extract_dir = if let Some(ref ed) = extract_dir {
                PathBuf::from(ed)
            } else {
                target_path.clone()
            };
            extract_zip(&zip_path, &final_extract_dir)?;
            let _ = std::fs::remove_file(&zip_path);
            return Ok(final_extract_dir.to_string_lossy().to_string());
        }
        return Ok(zip_path.to_string_lossy().to_string());
    }

    // Determine resume mode
    let (start_from, total_bytes) = if status == reqwest::StatusCode::PARTIAL_CONTENT {
        // 206: Server supports resume
        let total = response
            .headers()
            .get("content-range")
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.split('/').last())
            .and_then(|v| v.parse::<u64>().ok())
            .unwrap_or(0);
        (existing_bytes, total)
    } else if status.is_success() {
        // 200: Server doesn't support resume (or new download), start fresh
        let total = response
            .content_length()
            .or_else(|| {
                response
                    .headers()
                    .get("content-length")
                    .and_then(|v| v.to_str().ok())
                    .and_then(|v| v.parse::<u64>().ok())
            })
            .unwrap_or(0);
        (0u64, total)
    } else {
        return Err(format!("下载失败，状态码: {}", status));
    };

    // Open file in appropriate mode
    let mut file = if start_from > 0 {
        // Append mode for resume
        tokio::fs::OpenOptions::new()
            .append(true)
            .open(&zip_path)
            .await
            .map_err(|e| format!("打开文件失败: {}", e))?
    } else {
        // Create new file (overwrite if exists but server doesn't support resume)
        tokio::fs::File::create(&zip_path)
            .await
            .map_err(|e| format!("创建文件失败: {}", e))?
    };

    let mut stream = response.bytes_stream();
    let mut downloaded: u64 = start_from;

    while let Some(chunk_result) = stream.next().await {
        // Check cancel signal
        if *cancel_rx.borrow() {
            tokio::io::AsyncWriteExt::flush(&mut file).await.ok();
            return Err("下载已取消".to_string());
        }
        let chunk = chunk_result.map_err(|e| format!("读取数据失败: {}", e))?;
        tokio::io::AsyncWriteExt::write_all(&mut file, &chunk)
            .await
            .map_err(|e| format!("写入文件失败: {}", e))?;

        downloaded += chunk.len() as u64;

        let progress = if total_bytes > 0 {
            (downloaded as f64 / total_bytes as f64) * 100.0
        } else {
            0.0
        };

        let _ = app.emit(
            "llama-download-progress",
            serde_json::json!({
                "url": url,
                "downloaded_bytes": downloaded,
                "total_bytes": total_bytes,
                "progress_percent": progress,
            }),
        );
    }

    tokio::io::AsyncWriteExt::flush(&mut file)
        .await
        .map_err(|e| format!("刷新文件失败: {}", e))?;

    // Check if it's a zip file and extract
    if filename.to_lowercase().ends_with(".zip") {
        // Use caller-provided extract_dir if given, else default to target_dir itself (flat extraction)
        let final_extract_dir = if let Some(ref ed) = extract_dir {
            PathBuf::from(ed)
        } else {
            target_path.clone()
        };

        extract_zip(&zip_path, &final_extract_dir)?;

        // Clean up zip file
        let _ = std::fs::remove_file(&zip_path);

        Ok(final_extract_dir.to_string_lossy().to_string())
    } else {
        Ok(zip_path.to_string_lossy().to_string())
    }
}

fn extract_zip(zip_path: &PathBuf, extract_dir: &PathBuf) -> Result<(), String> {
    std::fs::create_dir_all(extract_dir)
        .map_err(|e| format!("创建解压目录失败: {}", e))?;

    let zip_path_str = zip_path.to_string_lossy().to_string();

    // 先解压到临时目录，再将所有文件平铺复制到目标目录（去掉 zip 内部的子目录结构）
    let tmp_dir = extract_dir.join("__zip_tmp__");
    let tmp_dir_str = tmp_dir.to_string_lossy().to_string();
    std::fs::create_dir_all(&tmp_dir)
        .map_err(|e| format!("创建临时解压目录失败: {}", e))?;

    // Step 1: 解压到临时目录（保留原始结构）
    let ps_cmd = format!(
        "Expand-Archive -Path '{}' -DestinationPath '{}' -Force",
        zip_path_str, tmp_dir_str
    );
    let mut cmd = tokio::process::Command::new("powershell");
    cmd.args(["-NoProfile", "-NonInteractive", "-Command", &ps_cmd]);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(0x08000000);

    let output = tokio::runtime::Handle::current()
        .block_on(async { cmd.output().await })
        .map_err(|e| format!("执行解压命令失败: {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let _ = std::fs::remove_dir_all(&tmp_dir);
        return Err(format!("解压失败: {}", stderr));
    }

    // Step 2: 递归收集临时目录中所有文件，平铺复制到 extract_dir 根目录
    fn collect_files(dir: &std::path::Path, files: &mut Vec<std::path::PathBuf>) {
        if let Ok(entries) = std::fs::read_dir(dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_file() {
                    files.push(path);
                } else if path.is_dir() {
                    collect_files(&path, files);
                }
            }
        }
    }

    let mut all_files = Vec::new();
    collect_files(&tmp_dir, &mut all_files);

    for src_file in &all_files {
        if let Some(fname) = src_file.file_name() {
            let dest = extract_dir.join(fname);
            std::fs::copy(src_file, &dest)
                .map_err(|e| format!("复制文件 {:?} 失败: {}", fname, e))?;
        }
    }

    // Step 3: 清理临时目录
    let _ = std::fs::remove_dir_all(&tmp_dir);

    Ok(())
}

// ── detect_cuda_libs ─────────────────────────────────────────────

#[tauri::command]
pub async fn detect_cuda_libs(backends_dir: String) -> Result<bool, String> {
    use std::path::Path;
    use std::fs;

    let base = Path::new(&backends_dir);
    if !base.exists() {
        return Ok(false);
    }

    // CUDA 相关 DLL 的前缀/模式
    let cuda_patterns = ["cublas", "cudart", "cufft", "cusolver", "cusparse", "curand", "nvcuda"];

    // 递归扫描子目录（深度2）
    fn scan_dir(dir: &Path, patterns: &[&str], depth: usize) -> bool {
        if depth == 0 { return false; }
        let entries = match fs::read_dir(dir) {
            Ok(e) => e,
            Err(_) => return false,
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() {
                if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                    let lower = name.to_lowercase();
                    if lower.ends_with(".dll") {
                        for pattern in patterns {
                            if lower.contains(pattern) {
                                return true;
                            }
                        }
                    }
                }
            } else if path.is_dir() {
                if scan_dir(&path, patterns, depth - 1) {
                    return true;
                }
            }
        }
        false
    }

    Ok(scan_dir(base, &cuda_patterns, 3))
}

// ── copy_cuda_libs ───────────────────────────────────────────────

/// 从源目录复制 CUDA 相关 DLL 到目标目录
#[tauri::command]
pub async fn copy_cuda_libs(source_dir: String, target_dir: String) -> Result<Vec<String>, String> {
    use std::fs;
    use std::path::Path;

    let src = Path::new(&source_dir);
    let dst = Path::new(&target_dir);

    if !src.exists() {
        return Err(format!("源目录不存在: {}", source_dir));
    }
    if !dst.exists() {
        fs::create_dir_all(dst).map_err(|e| format!("创建目标目录失败: {}", e))?;
    }

    let cuda_patterns = ["cublas", "cudart", "cufft", "cusolver", "cusparse", "curand", "nvcuda", "nvrtc", "nvjitlink"];
    let mut copied_files = Vec::new();

    let entries = fs::read_dir(src).map_err(|e| format!("读取源目录失败: {}", e))?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() {
            if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                let lower = name.to_lowercase();
                if lower.ends_with(".dll") {
                    let is_cuda = cuda_patterns.iter().any(|p| lower.contains(p));
                    if is_cuda {
                        let dest_path = dst.join(name);
                        fs::copy(&path, &dest_path)
                            .map_err(|e| format!("复制 {} 失败: {}", name, e))?;
                        copied_files.push(name.to_string());
                    }
                }
            }
        }
    }

    Ok(copied_files)
}

// ── detect_system_cuda_version ───────────────────────────────────

/// 检测系统 CUDA 版本（通过 nvidia-smi）
#[tauri::command]
pub async fn detect_system_cuda_version() -> Result<Option<String>, String> {
    let mut cmd = std::process::Command::new("nvidia-smi");
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
    }

    let output = match cmd.output() {
        Ok(out) => out,
        Err(_) => return Ok(None), // nvidia-smi 不可用
    };

    if !output.status.success() {
        return Ok(None);
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    // nvidia-smi 输出中包含 "CUDA Version: XX.X" 格式
    for line in stdout.lines() {
        if let Some(pos) = line.find("CUDA Version:") {
            let version_part = &line[pos + "CUDA Version:".len()..];
            let version = version_part.trim().split_whitespace().next().unwrap_or("").trim();
            if !version.is_empty() {
                return Ok(Some(version.to_string()));
            }
        }
    }
    Ok(None)
}

// ── cancel / pause backend download ─────────────────────────────

#[tauri::command]
pub async fn cancel_backend_download(url: String, state: State<'_, BackendDownloadState>) -> Result<(), String> {
    let cancellers = state.cancellers.lock().await;
    if let Some(sender) = cancellers.get(&url) {
        let _ = sender.send(true);
    }
    Ok(())
}

#[tauri::command]
pub async fn pause_backend_download(url: String, state: State<'_, BackendDownloadState>) -> Result<(), String> {
    // 暂停 = 取消但保留文件（断点续传已支持）
    let cancellers = state.cancellers.lock().await;
    if let Some(sender) = cancellers.get(&url) {
        let _ = sender.send(true);
    }
    Ok(())
}
