use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;
use tauri::{Emitter, State};
use tokio::io::AsyncWriteExt;
use tokio::sync::Mutex;
use tokio_util::sync::CancellationToken;
use uuid::Uuid;

// ── Data Structures ──────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HfModelResult {
    pub id: String,
    pub author: String,
    pub model_name: String,
    pub downloads: u64,
    pub likes: u64,
    pub tags: Vec<String>,
    pub last_modified: String,
    pub capabilities: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HfFileInfo {
    pub filename: String,
    pub size_bytes: u64,
    pub size_display: String,
    pub quantization: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadTask {
    pub id: String,
    pub url: String,
    pub filename: String,
    pub target_path: String,
    pub total_bytes: u64,
    pub downloaded_bytes: u64,
    pub progress_percent: f32,
    pub status: String,
    pub speed_bytes_per_sec: u64,
    pub error: Option<String>,
}

pub struct DownloadState {
    pub tasks: Arc<Mutex<HashMap<String, DownloadTask>>>,
    pub cancel_tokens: Arc<Mutex<HashMap<String, CancellationToken>>>,
}

impl Default for DownloadState {
    fn default() -> Self {
        Self {
            tasks: Arc::new(Mutex::new(HashMap::new())),
            cancel_tokens: Arc::new(Mutex::new(HashMap::new())),
        }
    }
}

// ── Helper Functions ─────────────────────────────────────────────────────────

fn infer_capabilities(tags: &[String], model_id: &str) -> Vec<String> {
    let mut caps = Vec::new();
    let tags_lower: Vec<String> = tags.iter().map(|t| t.to_lowercase()).collect();
    let id_lower = model_id.to_lowercase();

    if tags_lower.iter().any(|t| t.contains("vision")) || id_lower.contains("vl") {
        caps.push("Vision".to_string());
    }
    if tags_lower
        .iter()
        .any(|t| t.contains("function-calling") || t.contains("tool-use"))
    {
        caps.push("Tools".to_string());
    }
    if tags_lower.iter().any(|t| t.contains("reasoning")) || id_lower.contains("think") {
        caps.push("Thinking".to_string());
    }
    if tags_lower.iter().any(|t| t.contains("code")) {
        caps.push("Code".to_string());
    }

    caps
}

fn format_size(bytes: u64) -> String {
    const KB: u64 = 1024;
    const MB: u64 = KB * 1024;
    const GB: u64 = MB * 1024;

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

fn infer_quantization(filename: &str) -> Option<String> {
    let upper = filename.to_uppercase();
    if let Some(pos) = upper.find('Q') {
        let rest = &upper[pos..];
        if rest.len() >= 2 && rest.chars().nth(1).map_or(false, |c| c.is_ascii_digit()) {
            let end = rest
                .find(|c: char| !c.is_ascii_alphanumeric() && c != '_')
                .unwrap_or(rest.len());
            return Some(rest[..end].to_string());
        }
    }
    None
}

// ── HuggingFace Search ──────────────────────────────────────────────────────

#[tauri::command]
pub async fn search_hf_models(
    query: String,
    limit: u32,
    author: Option<String>,
    sort: Option<String>,
) -> Result<Vec<HfModelResult>, String> {
    let sort_field = sort.as_deref().unwrap_or("downloads");
    
    // Build base URL
    let url = if let Some(ref author_val) = author {
        // If author specified, use author filter
        if query.trim().is_empty() {
            format!(
                "https://huggingface.co/api/models?author={}&filter=gguf&sort={}&direction=-1&limit={}",
                author_val,
                sort_field,
                limit
            )
        } else {
            format!(
                "https://huggingface.co/api/models?search={}&author={}&filter=gguf&sort={}&direction=-1&limit={}",
                query.replace(' ', "+"),
                author_val,
                sort_field,
                limit
            )
        }
    } else if query.trim().is_empty() {
        format!(
            "https://huggingface.co/api/models?filter=gguf&sort={}&direction=-1&limit={}",
            sort_field,
            limit
        )
    } else {
        format!(
            "https://huggingface.co/api/models?search={}&filter=gguf&sort={}&direction=-1&limit={}",
            query.replace(' ', "+"),
            sort_field,
            limit
        )
    };

    let client = reqwest::Client::new();
    let response = client
        .get(&url)
        .header("User-Agent", "UnioLLM/0.1.0")
        .send()
        .await
        .map_err(|e| format!("请求 HuggingFace API 失败: {}", e))?;

    if !response.status().is_success() {
        return Err(format!(
            "HuggingFace API 返回错误状态: {}",
            response.status()
        ));
    }

    let json: serde_json::Value = response
        .json()
        .await
        .map_err(|e| format!("解析 HuggingFace 响应失败: {}", e))?;

    let models = json
        .as_array()
        .ok_or("HuggingFace API 返回格式异常")?;

    let mut results = Vec::new();
    for model in models {
        let id = model["id"].as_str().unwrap_or("").to_string();
        let parts: Vec<&str> = id.split('/').collect();
        let author = parts.first().unwrap_or(&"").to_string();
        let model_name = parts.get(1).unwrap_or(&"").to_string();

        let tags: Vec<String> = model["tags"]
            .as_array()
            .map(|arr| {
                arr.iter()
                    .filter_map(|t| t.as_str().map(String::from))
                    .collect()
            })
            .unwrap_or_default();

        let capabilities = infer_capabilities(&tags, &id);

        results.push(HfModelResult {
            id,
            author,
            model_name,
            downloads: model["downloads"].as_u64().unwrap_or(0),
            likes: model["likes"].as_u64().unwrap_or(0),
            tags,
            last_modified: model["lastModified"]
                .as_str()
                .unwrap_or("")
                .to_string(),
            capabilities,
        });
    }

    Ok(results)
}

// ── HuggingFace Model Files ─────────────────────────────────────────────────

#[tauri::command]
pub async fn get_hf_model_files(model_id: String) -> Result<Vec<HfFileInfo>, String> {
    if model_id.is_empty() {
        return Err("模型 ID 不能为空".to_string());
    }

    // 不对整个 model_id 编码（会错误地把 '/' 编成 '%2F'）
    // 仅对每个 path segment 单独编码，保留分隔符 '/'
    let encoded_id = model_id
        .split('/')
        .map(|seg| urlencoding::encode(seg).into_owned())
        .collect::<Vec<_>>()
        .join("/");
    let url = format!("https://huggingface.co/api/models/{}", encoded_id);

    let client = reqwest::Client::new();
    let response = client
        .get(&url)
        .header("User-Agent", "UnioLLM/0.1.0")
        .send()
        .await
        .map_err(|e| format!("请求 HuggingFace 模型文件失败: {}", e))?;

    if !response.status().is_success() {
        return Err(format!(
            "HuggingFace API 返回错误状态: {}",
            response.status()
        ));
    }

    let json: serde_json::Value = response
        .json()
        .await
        .map_err(|e| format!("解析 HuggingFace 响应失败: {}", e))?;

    let siblings = json["siblings"]
        .as_array()
        .ok_or("模型文件列表格式异常: siblings 字段缺失或不是数组")?;

    let mut files = Vec::new();
    for sibling in siblings {
        // 支持多种字段名：rfilename（HF 标准）、filename（兼容格式）
        let filename = sibling
            .get("rfilename")
            .or_else(|| sibling.get("filename"))
            .and_then(|v| v.as_str())
            .unwrap_or("");

        if filename.is_empty() || !filename.to_lowercase().ends_with(".gguf") {
            continue;
        }

        // 支持 size 字段（HF 标准）和 lfs 对象中的 size
        let size_bytes = sibling
            .get("size")
            .and_then(|v| v.as_u64())
            .or_else(|| {
                sibling
                    .get("lfs")
                    .and_then(|lfs| lfs.get("size"))
                    .and_then(|v| v.as_u64())
            })
            .unwrap_or(0);

        files.push(HfFileInfo {
            quantization: infer_quantization(&filename),
            filename: filename.to_string(),
            size_bytes,
            size_display: if size_bytes > 0 {
                format_size(size_bytes)
            } else {
                "未知大小".to_string()
            },
        });
    }

    Ok(files)
}

// ── ModelScope Search ───────────────────────────────────────────────────────

#[tauri::command]
pub async fn search_modelscope_models(
    query: String,
    limit: u32,
) -> Result<Vec<HfModelResult>, String> {
    let url = "https://modelscope.cn/api/v1/models/";

    let client = reqwest::Client::new();

    // ModelScope search API uses PUT with a JSON body containing Search, Path, PageNumber, PageSize
    // Append "GGUF" to the search query to find relevant models
    let enhanced_query = if query.trim().to_uppercase().contains("GGUF") {
        query.trim().to_string()
    } else {
        format!("{} GGUF", query.trim())
    };

    let body = serde_json::json!({
        "Path": "",
        "PageNumber": 1,
        "PageSize": limit,
        "Search": enhanced_query,
    });

    let response = client
        .put(url)
        .json(&body)
        .header("User-Agent", "UnioLLM/0.1.0")
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|e| format!("请求 ModelScope API 失败: {}", e))?;

    if !response.status().is_success() {
        return Err(format!(
            "ModelScope API 返回错误状态: {}",
            response.status()
        ));
    }

    let json: serde_json::Value = response
        .json()
        .await
        .map_err(|e| format!("解析 ModelScope 响应失败: {}", e))?;

    // ModelScope 响应格式：{ "Code": 200, "Data": { "Models": [...] } }
    let models = json
        .get("Data")
        .and_then(|d| d.get("Models"))
        .and_then(|m| m.as_array())
        .ok_or_else(|| format!("ModelScope API 响应格式异常: {}", json))?;

    let mut results = Vec::new();
    for model in models {
        let name = model["Name"].as_str().unwrap_or("").to_string();
        // Path 字段是 owner/namespace
        let owner_name = model["Path"].as_str().unwrap_or("").to_string();

        if name.is_empty() {
            continue;
        }

        // 跳过名称中不含 "GGUF" 的模型（大概率不含 GGUF 文件）
        if !name.to_uppercase().contains("GGUF") {
            continue;
        }

        let id = if owner_name.is_empty() {
            name.clone()
        } else {
            format!("{}/{}", owner_name, name)
        };

        let tags: Vec<String> = model
            .get("Tags")
            .and_then(|t| t.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(|t| t.as_str().map(String::from))
                    .collect()
            })
            .unwrap_or_default();

        let capabilities = infer_capabilities(&tags, &id);

        let downloads = model
            .get("Downloads")
            .and_then(|v| v.as_u64())
            .unwrap_or(0);

        // ModelScope 使用 Stars 而非 Likes
        let likes = model
            .get("Stars")
            .and_then(|v| v.as_u64())
            .unwrap_or(0);

        // LastUpdatedTime 是 Unix 时间戳（秒），转为可读字符串
        let last_modified = model
            .get("LastUpdatedTime")
            .and_then(|v| v.as_i64())
            .map(|ts| {
                // 转换为本地时间字符串
                let secs = if ts >= 0 { ts as u64 } else { 0_u64 };
                use std::time::UNIX_EPOCH;
                let dur = std::time::Duration::from_secs(secs);
                let dt: chrono::DateTime<chrono::Local> =
                    (UNIX_EPOCH + dur).into();
                dt.format("%Y-%m-%d %H:%M").to_string()
            })
            .unwrap_or_default();

        results.push(HfModelResult {
            id,
            author: owner_name,
            model_name: name,
            downloads,
            likes,
            tags,
            last_modified,
            capabilities,
        });
    }

    Ok(results)
}

// ── ModelScope Model Files ───────────────────────────────────────────────────

#[tauri::command]
pub async fn get_modelscope_model_files(
    model_id: String,
) -> Result<Vec<HfFileInfo>, String> {
    if model_id.is_empty() {
        return Err("模型 ID 不能为空".to_string());
    }

    // model_id 格式为 owner/name，按 '/' 分段编码保留分隔符
    let encoded_id = model_id
        .split('/')
        .map(|seg| urlencoding::encode(seg).into_owned())
        .collect::<Vec<_>>()
        .join("/");

    let url = format!(
        "https://modelscope.cn/api/v1/models/{}/repo/files?Revision=master&Recursive=True",
        encoded_id
    );

    let client = reqwest::Client::new();
    let response = client
        .get(&url)
        .header("User-Agent", "UnioLLM/0.1.0")
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|e| format!("请求 ModelScope 文件列表失败: {}", e))?;

    if !response.status().is_success() {
        return Err(format!(
            "ModelScope API 返回错误状态: {}",
            response.status()
        ));
    }

    let json: serde_json::Value = response
        .json()
        .await
        .map_err(|e| format!("解析 ModelScope 文件列表响应失败: {}", e))?;

    // ModelScope 响应格式：{ "Code": 200, "Data": { "Files": [...] } }
    let files_array = json
        .get("Data")
        .and_then(|d| d.get("Files"))
        .and_then(|f| f.as_array())
        .ok_or_else(|| format!("ModelScope 文件列表响应格式异常: {}", json))?;

    let mut files = Vec::new();
    for file in files_array {
        // 文件名可能在 Name、Path 或 FilePath 字段
        let filename = file
            .get("Name")
            .or_else(|| file.get("Path"))
            .or_else(|| file.get("FilePath"))
            .and_then(|v| v.as_str())
            .unwrap_or("");

        if filename.is_empty() || !filename.to_lowercase().ends_with(".gguf") {
            continue;
        }

        // 文件大小可能在 Size 或 Bytes 字段
        let size_bytes = file
            .get("Size")
            .and_then(|v| v.as_u64())
            .or_else(|| file.get("Bytes").and_then(|v| v.as_u64()))
            .unwrap_or(0);

        files.push(HfFileInfo {
            quantization: infer_quantization(filename),
            filename: filename.to_string(),
            size_bytes,
            size_display: if size_bytes > 0 {
                format_size(size_bytes)
            } else {
                "未知大小".to_string()
            },
        });
    }

    Ok(files)
}

// ── Download Commands ────────────────────────────────────────────────────────

#[tauri::command]
pub async fn start_download(
    url: String,
    target_dir: String,
    filename: String,
    app: tauri::AppHandle,
    state: State<'_, DownloadState>,
) -> Result<String, String> {
    let task_id = Uuid::new_v4().to_string();
    let target_path = PathBuf::from(&target_dir).join(&filename);
    let part_path = PathBuf::from(format!("{}.part", target_path.display()));
    let target_path_str = target_path.to_string_lossy().to_string();

    // Create parent directory
    if let Some(parent) = target_path.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|e| format!("创建目录失败: {}", e))?;
    }

    // Check for existing partial download
    let downloaded_bytes = if part_path.exists() {
        std::fs::metadata(&part_path).map(|m| m.len()).unwrap_or(0)
    } else {
        0
    };

    let task = DownloadTask {
        id: task_id.clone(),
        url: url.clone(),
        filename: filename.clone(),
        target_path: target_path_str,
        total_bytes: 0,
        downloaded_bytes,
        progress_percent: 0.0,
        status: "downloading".to_string(),
        speed_bytes_per_sec: 0,
        error: None,
    };

    {
        let mut tasks = state.tasks.lock().await;
        tasks.insert(task_id.clone(), task);
    }

    let cancel_token = CancellationToken::new();
    {
        let mut tokens = state.cancel_tokens.lock().await;
        tokens.insert(task_id.clone(), cancel_token.clone());
    }

    let task_id_return = task_id.clone();

    // Spawn download worker
    let tasks_arc = state.tasks.clone();
    let cancel_tokens_arc = state.cancel_tokens.clone();
    let app_clone = app.clone();

    tokio::spawn(async move {
        download_worker(
            task_id,
            url,
            part_path,
            target_path,
            downloaded_bytes,
            tasks_arc,
            cancel_tokens_arc,
            cancel_token,
            app_clone,
        )
        .await;
    });

    Ok(task_id_return)
}

async fn download_worker(
    task_id: String,
    url: String,
    part_path: PathBuf,
    target_path: PathBuf,
    initial_bytes: u64,
    tasks: Arc<Mutex<HashMap<String, DownloadTask>>>,
    cancel_tokens: Arc<Mutex<HashMap<String, CancellationToken>>>,
    cancel_token: CancellationToken,
    app: tauri::AppHandle,
) {
    let client = reqwest::Client::new();

    // Build request with Range header for resume
    let mut request = client
        .get(&url)
        .header("User-Agent", "UnioLLM/0.1.0");
    if initial_bytes > 0 {
        request = request.header("Range", format!("bytes={}-", initial_bytes));
    }

    let response = match request.send().await {
        Ok(r) => r,
        Err(e) => {
            let mut tasks_map = tasks.lock().await;
            if let Some(task) = tasks_map.get_mut(&task_id) {
                task.status = "error".to_string();
                task.error = Some(format!("下载请求失败: {}", e));
            }
            return;
        }
    };

    let status = response.status();
    let supports_resume = status == reqwest::StatusCode::PARTIAL_CONTENT;

    let (total_bytes, start_from) = if initial_bytes > 0 && supports_resume {
        let total = response
            .headers()
            .get("content-range")
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.split('/').last())
            .and_then(|v| v.parse::<u64>().ok())
            .unwrap_or(0);
        (total, initial_bytes)
    } else if initial_bytes > 0 {
        // Server doesn't support resume, start from scratch
        let total = response.content_length()
            .or_else(|| {
                response.headers()
                    .get("content-length")
                    .and_then(|v| v.to_str().ok())
                    .and_then(|v| v.parse::<u64>().ok())
            })
            .unwrap_or(0);
        (total, 0)
    } else {
        let total = response.content_length()
            .or_else(|| {
                response.headers()
                    .get("content-length")
                    .and_then(|v| v.to_str().ok())
                    .and_then(|v| v.parse::<u64>().ok())
            })
            .unwrap_or(0);
        (total, 0)
    };

    // Update total bytes
    {
        let mut tasks_map = tasks.lock().await;
        if let Some(task) = tasks_map.get_mut(&task_id) {
            task.total_bytes = total_bytes;
            if start_from == 0 && initial_bytes > 0 {
                task.downloaded_bytes = 0;
            }
        }
    }

    // Emit initial state with total_bytes so frontend can show progress immediately
    {
        let tasks_map = tasks.lock().await;
        if let Some(t) = tasks_map.get(&task_id) {
            let _ = app.emit("download-progress", t.clone());
        }
    }

    // Open file
    let file_result = if start_from > 0 {
        tokio::fs::OpenOptions::new()
            .append(true)
            .open(&part_path)
            .await
    } else {
        tokio::fs::File::create(&part_path).await
    };

    let mut file = match file_result {
        Ok(f) => f,
        Err(e) => {
            let mut tasks_map = tasks.lock().await;
            if let Some(task) = tasks_map.get_mut(&task_id) {
                task.status = "error".to_string();
                task.error = Some(format!("创建文件失败: {}", e));
            }
            return;
        }
    };

    // Stream download
    let mut stream = response.bytes_stream();
    let mut downloaded = start_from;
    let mut last_speed_update = std::time::Instant::now();
    let mut bytes_since_update: u64 = 0;

    while let Some(chunk_result) = stream.next().await {
        // Check cancellation
        if cancel_token.is_cancelled() {
            let _ = file.flush().await;
            let task_snapshot = {
                let mut tasks_map = tasks.lock().await;
                tasks_map.get_mut(&task_id).map(|task| {
                    task.status = "paused".to_string();
                    task.speed_bytes_per_sec = 0;
                    task.clone()
                })
            };
            if let Some(t) = task_snapshot {
                let _ = app.emit("download-progress", t);
            }
            return;
        }

        let chunk = match chunk_result {
            Ok(c) => c,
            Err(e) => {
                let mut tasks_map = tasks.lock().await;
                if let Some(task) = tasks_map.get_mut(&task_id) {
                    task.status = "error".to_string();
                    task.error = Some(format!("下载数据读取失败: {}", e));
                }
                let _ = file.flush().await;
                return;
            }
        };

        if let Err(e) = file.write_all(&chunk).await {
            let mut tasks_map = tasks.lock().await;
            if let Some(task) = tasks_map.get_mut(&task_id) {
                task.status = "error".to_string();
                task.error = Some(format!("写入文件失败: {}", e));
            }
            return;
        }

        downloaded += chunk.len() as u64;
        bytes_since_update += chunk.len() as u64;

        let now = std::time::Instant::now();
        let elapsed_ms = now.duration_since(last_speed_update).as_millis();

        if elapsed_ms >= 500 {
            let speed = if elapsed_ms > 0 {
                bytes_since_update * 1000 / elapsed_ms as u64
            } else {
                0
            };

            let progress = if total_bytes > 0 {
                (downloaded as f32 / total_bytes as f32) * 100.0
            } else {
                0.0
            };

            {
                let mut tasks_map = tasks.lock().await;
                if let Some(task) = tasks_map.get_mut(&task_id) {
                    task.downloaded_bytes = downloaded;
                    task.progress_percent = progress;
                    task.speed_bytes_per_sec = speed;
                }
            }

            // Emit full task snapshot (camelCase via serde)
            let task_snapshot = {
                let tasks_map = tasks.lock().await;
                tasks_map.get(&task_id).cloned()
            };
            if let Some(t) = task_snapshot {
                let _ = app.emit("download-progress", t);
            }

            bytes_since_update = 0;
            last_speed_update = now;
        }
    }

    // Download complete - flush and rename
    let _ = file.flush().await;

    match tokio::fs::rename(&part_path, &target_path).await {
        Ok(_) => {
            let task_snapshot = {
                let mut tasks_map = tasks.lock().await;
                tasks_map.get_mut(&task_id).map(|task| {
                    task.status = "completed".to_string();
                    // If total_bytes was unknown (0), set it to the actual downloaded amount
                    if task.total_bytes == 0 {
                        task.total_bytes = task.downloaded_bytes;
                    } else {
                        task.downloaded_bytes = task.total_bytes;
                    }
                    task.progress_percent = 100.0;
                    task.speed_bytes_per_sec = 0;
                    task.clone()
                })
            };
            if let Some(t) = task_snapshot {
                let _ = app.emit("download-progress", t);
            }
        }
        Err(e) => {
            let mut tasks_map = tasks.lock().await;
            if let Some(task) = tasks_map.get_mut(&task_id) {
                task.status = "error".to_string();
                task.error = Some(format!("重命名文件失败: {}", e));
            }
        }
    }

    // Clean up cancel token
    let mut tokens = cancel_tokens.lock().await;
    tokens.remove(&task_id);
}

#[tauri::command]
pub async fn pause_download(
    task_id: String,
    state: State<'_, DownloadState>,
) -> Result<(), String> {
    let tokens = state.cancel_tokens.lock().await;
    let token = tokens
        .get(&task_id)
        .ok_or("下载任务不存在")?;
    token.cancel();
    Ok(())
}

#[tauri::command]
pub async fn resume_download(
    task_id: String,
    app: tauri::AppHandle,
    state: State<'_, DownloadState>,
) -> Result<(), String> {
    // Get task info and update status
    let (url, _filename, target_path_str, downloaded_bytes) = {
        let mut tasks_map = state.tasks.lock().await;
        let task = tasks_map
            .get_mut(&task_id)
            .ok_or("下载任务不存在")?;

        if task.status != "paused" {
            return Err("任务不在暂停状态".to_string());
        }

        task.status = "downloading".to_string();
        let url = task.url.clone();
        let filename = task.filename.clone();
        let target_path_str = task.target_path.clone();
        let downloaded_bytes = task.downloaded_bytes;
        (url, filename, target_path_str, downloaded_bytes)
    };

    let target_path = PathBuf::from(&target_path_str);
    let part_path = PathBuf::from(format!("{}.part", target_path.display()));

    // Create new cancel token
    let new_token = CancellationToken::new();
    {
        let mut tokens = state.cancel_tokens.lock().await;
        tokens.insert(task_id.clone(), new_token.clone());
    }

    let tasks_arc = state.tasks.clone();
    let cancel_tokens_arc = state.cancel_tokens.clone();
    let app_clone = app;

    tokio::spawn(async move {
        download_worker(
            task_id,
            url,
            part_path,
            target_path,
            downloaded_bytes,
            tasks_arc,
            cancel_tokens_arc,
            new_token,
            app_clone,
        )
        .await;
    });

    Ok(())
}

#[tauri::command]
pub async fn cancel_download(
    task_id: String,
    state: State<'_, DownloadState>,
) -> Result<(), String> {
    // Cancel the token first
    {
        let tokens = state.cancel_tokens.lock().await;
        if let Some(token) = tokens.get(&task_id) {
            token.cancel();
        }
    }

    // Remove task and cancel token
    {
        let mut tasks_map = state.tasks.lock().await;
        tasks_map.remove(&task_id);
    }
    {
        let mut tokens = state.cancel_tokens.lock().await;
        tokens.remove(&task_id);
    }

    Ok(())
}

#[tauri::command]
pub async fn get_download_tasks(
    state: State<'_, DownloadState>,
) -> Result<Vec<DownloadTask>, String> {
    let tasks = state.tasks.lock().await;
    Ok(tasks.values().cloned().collect())
}
