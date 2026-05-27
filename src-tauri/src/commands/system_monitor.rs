use serde::{Deserialize, Serialize};
use std::sync::{Mutex, OnceLock};
use std::time::Instant;
use sysinfo::{Components, Disks, System};

// ── Data Structures ──────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemMonitorData {
    pub cpu_usage_percent: f32,
    pub cpu_temperature: Option<f32>,
    pub memory_total_mb: u64,
    pub memory_used_mb: u64,
    pub memory_usage_percent: f32,
    pub disk_total_gb: f64,
    pub disk_used_gb: f64,
    pub disk_usage_percent: f32,
    pub disk_read_speed_mb: f64,
    pub disk_write_speed_mb: f64,
}

// ── Disk I/O tracking ────────────────────────────────────────────

fn last_disk_io() -> &'static Mutex<(u64, u64, Instant)> {
    static INSTANCE: OnceLock<Mutex<(u64, u64, Instant)>> = OnceLock::new();
    INSTANCE.get_or_init(|| Mutex::new((0, 0, Instant::now())))
}

// ── Collect System Data ───────────────────────────────────────────

pub fn collect_system_data() -> SystemMonitorData {
    let mut sys = System::new_all();
    sys.refresh_all();

    // CPU 使用率（所有核心平均值）
    let cpu_usage: f32 = {
        let cpus = sys.cpus();
        if cpus.is_empty() {
            0.0
        } else {
            cpus.iter().map(|c| c.cpu_usage()).sum::<f32>() / cpus.len() as f32
        }
    };

    // CPU 温度（通过 Components 获取）
    let cpu_temperature: Option<f32> = {
        let components = Components::new_with_refreshed_list();
        components
            .iter()
            .find(|c| {
                let label = c.label().to_lowercase();
                label.contains("cpu") || label.contains("core") || label.contains("package")
            })
            .map(|c| c.temperature())
    };

    // 内存
    let memory_total_mb = sys.total_memory() / 1024 / 1024;
    let memory_used_mb = sys.used_memory() / 1024 / 1024;
    let memory_usage_percent = if memory_total_mb > 0 {
        (memory_used_mb as f32 / memory_total_mb as f32) * 100.0
    } else {
        0.0
    };

    // 磁盘容量（累加所有磁盘）
    let (disk_total_gb, disk_used_gb, disk_usage_percent) = {
        let disks = Disks::new_with_refreshed_list();
        let total: u64 = disks.iter().map(|d| d.total_space()).sum();
        let available: u64 = disks.iter().map(|d| d.available_space()).sum();
        let used = total.saturating_sub(available);
        let total_gb = total as f64 / 1024.0 / 1024.0 / 1024.0;
        let used_gb = used as f64 / 1024.0 / 1024.0 / 1024.0;
        let usage_percent = if total > 0 {
            (used_gb / total_gb * 100.0) as f32
        } else {
            0.0
        };
        (total_gb, used_gb, usage_percent)
    };

    // 磁盘读写速度（累加所有进程的 disk_usage，计算差值）
    let (disk_read_speed_mb, disk_write_speed_mb) = {
        let total_read: u64 = sys
            .processes()
            .values()
            .map(|p| p.disk_usage().read_bytes)
            .sum();
        let total_write: u64 = sys
            .processes()
            .values()
            .map(|p| p.disk_usage().written_bytes)
            .sum();

        let mut last = last_disk_io().lock().unwrap();
        let elapsed = last.2.elapsed().as_secs_f64();
        let read_speed = if elapsed > 0.1 && total_read >= last.0 {
            (total_read - last.0) as f64 / elapsed / 1024.0 / 1024.0
        } else {
            0.0
        };
        let write_speed = if elapsed > 0.1 && total_write >= last.1 {
            (total_write - last.1) as f64 / elapsed / 1024.0 / 1024.0
        } else {
            0.0
        };
        *last = (total_read, total_write, Instant::now());
        (read_speed, write_speed)
    };

    SystemMonitorData {
        cpu_usage_percent: cpu_usage,
        cpu_temperature,
        memory_total_mb,
        memory_used_mb,
        memory_usage_percent,
        disk_total_gb,
        disk_used_gb,
        disk_usage_percent,
        disk_read_speed_mb,
        disk_write_speed_mb,
    }
}

// ── Tauri Command ─────────────────────────────────────────────────

#[tauri::command]
pub async fn get_system_info() -> Result<SystemMonitorData, String> {
    Ok(collect_system_data())
}
