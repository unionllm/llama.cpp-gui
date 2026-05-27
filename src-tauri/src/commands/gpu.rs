use crate::commands::system_monitor::collect_system_data;
use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, OnceLock};
#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;
use tauri::Emitter;
use tokio::sync::Mutex;

// ── Data Structures ──────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GpuInfo {
    pub index: u32,
    pub name: String,
    pub vram_total_mb: u64,
    pub vram_used_mb: u64,
    pub vram_free_mb: u64,
    pub utilization_percent: u32,
    pub temperature: Option<u32>,
    pub memory_temperature: Option<u32>,
    pub driver_version: String,
    pub cuda_version: Option<String>,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GpuMonitorData {
    pub gpus: Vec<GpuInfo>,
    pub has_nvidia: bool,
    pub has_vulkan: bool,
    pub cuda_version: Option<String>,
    pub timestamp: u64,
}

pub struct GpuState {
    pub monitoring: Arc<AtomicBool>,
    pub latest_data: Arc<Mutex<Option<GpuMonitorData>>>,
}

impl GpuState {
    pub fn new() -> Self {
        Self {
            monitoring: Arc::new(AtomicBool::new(false)),
            latest_data: Arc::new(Mutex::new(None)),
        }
    }
}

// ── NVIDIA-SMI Query ─────────────────────────────────────────────

fn cached_cuda_version() -> Option<String> {
    static CACHE: OnceLock<Option<String>> = OnceLock::new();
    CACHE
        .get_or_init(|| {
            let mut cmd = std::process::Command::new("nvidia-smi");
            #[cfg(target_os = "windows")]
            cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
            match cmd.output() {
                Ok(output) => {
                    let stdout = String::from_utf8_lossy(&output.stdout);
                    stdout.lines().find_map(|line| {
                        line.find("CUDA Version:").and_then(|idx| {
                            let rest = &line[idx + "CUDA Version:".len()..];
                            rest.trim()
                                .split_whitespace()
                                .next()
                                .map(|v| v.to_string())
                        })
                    })
                }
                Err(_) => None,
            }
        })
        .clone()
}

async fn query_nvidia_smi() -> Result<Vec<GpuInfo>, String> {
    let mut cmd = tokio::process::Command::new("nvidia-smi");
    cmd.args([
        "--query-gpu",
        "index,name,memory.total,memory.used,memory.free,utilization.gpu,temperature.gpu,temperature.memory,driver_version",
        "--format",
        "csv,noheader,nounits",
    ]);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
    let output = cmd
        .output()
        .await
        .map_err(|e| format!("Failed to execute nvidia-smi: {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("nvidia-smi failed: {}", stderr));
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let mut gpus = Vec::new();
    let cuda_version = cached_cuda_version();

    for line in stdout.lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }

        let parts: Vec<&str> = line.split(", ").collect();
        if parts.len() < 9 {
            continue;
        }

        let index = parts[0].trim().parse::<u32>().unwrap_or(0);
        let name = parts[1].trim().to_string();
        let vram_total_mb = parts[2].trim().parse::<u64>().unwrap_or(0);
        let vram_used_mb = parts[3].trim().parse::<u64>().unwrap_or(0);
        let vram_free_mb = parts[4].trim().parse::<u64>().unwrap_or(0);
        let utilization_percent = parts[5].trim().parse::<u32>().unwrap_or(0);
        let temperature = parts[6].trim().parse::<u32>().ok();
        let memory_temperature = parts[7].trim().parse::<u32>().ok();
        let driver_version = parts[8].trim().to_string();

        // Calculate VRAM usage percentage for status
        let vram_usage_percent = if vram_total_mb > 0 {
            (vram_used_mb as f64 / vram_total_mb as f64 * 100.0) as u32
        } else {
            0
        };

        let status = if vram_usage_percent > 85 {
            "red".to_string()
        } else if vram_usage_percent > 60 {
            "yellow".to_string()
        } else {
            "green".to_string()
        };

        gpus.push(GpuInfo {
            index,
            name,
            vram_total_mb,
            vram_used_mb,
            vram_free_mb,
            utilization_percent,
            temperature,
            memory_temperature,
            driver_version,
            cuda_version: cuda_version.clone(),
            status,
        });
    }

    Ok(gpus)
}

// ── Vulkan Detection ─────────────────────────────────────────────

async fn check_vulkan() -> bool {
    // Try running vulkaninfo --summary to check Vulkan availability
    let mut cmd = tokio::process::Command::new("vulkaninfo");
    cmd.args(["--summary"]);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
    match cmd.output().await {
        Ok(output) => output.status.success(),
        Err(_) => false,
    }
}

// ── Collect GPU Data ─────────────────────────────────────────────

async fn collect_gpu_data() -> GpuMonitorData {
    let nvidia_result = query_nvidia_smi().await;
    let has_nvidia = nvidia_result.is_ok();
    let gpus = nvidia_result.unwrap_or_default();
    let cuda_version = if has_nvidia {
        cached_cuda_version()
    } else {
        None
    };

    let has_vulkan = check_vulkan().await;

    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();

    GpuMonitorData {
        gpus,
        has_nvidia,
        has_vulkan,
        cuda_version,
        timestamp,
    }
}

// ── Tauri Commands ───────────────────────────────────────────────

#[tauri::command]
pub async fn get_gpu_info(state: tauri::State<'_, GpuState>) -> Result<GpuMonitorData, String> {
    // Return cached data if available, otherwise collect fresh data
    {
        let cached = state.latest_data.lock().await;
        if let Some(data) = cached.clone() {
            return Ok(data);
        }
    }

    let data = collect_gpu_data().await;
    Ok(data)
}

#[tauri::command]
pub async fn start_gpu_monitor(
    app: tauri::AppHandle,
    state: tauri::State<'_, GpuState>,
) -> Result<(), String> {
    // If already monitoring, do nothing
    if state.monitoring.load(Ordering::SeqCst) {
        return Ok(());
    }

    state.monitoring.store(true, Ordering::SeqCst);

    let monitoring = state.monitoring.clone();
    let latest_data = state.latest_data.clone();
    let app_handle = app.clone();

    tokio::spawn(async move {
        while monitoring.load(Ordering::SeqCst) {
            let data = collect_gpu_data().await;

            // Update cached data
            {
                let mut cached = latest_data.lock().await;
                *cached = Some(data.clone());
            }

            // Emit event to frontend
            if let Err(e) = app_handle.emit("gpu-update", &data) {
                eprintln!("Failed to emit gpu-update event: {}", e);
            }

            // Collect and emit system monitor data
            let sys_data = collect_system_data();
            if let Err(e) = app_handle.emit("system-update", &sys_data) {
                eprintln!("Failed to emit system-update event: {}", e);
            }

            // Wait 2 seconds, checking monitoring flag every 200ms for responsive stop
            for _ in 0..10 {
                if !monitoring.load(Ordering::SeqCst) {
                    return;
                }
                tokio::time::sleep(tokio::time::Duration::from_millis(200)).await;
            }
        }
    });

    Ok(())
}

#[tauri::command]
pub async fn stop_gpu_monitor(state: tauri::State<'_, GpuState>) -> Result<(), String> {
    state.monitoring.store(false, Ordering::SeqCst);
    Ok(())
}
