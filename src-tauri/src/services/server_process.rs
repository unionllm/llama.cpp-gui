use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};
use std::time::Instant;
#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;
use tauri::AppHandle;
use tauri::Emitter;
use tokio::process::{Child, Command};

// ---------------------------------------------------------------------------
// Windows Job Object – ensures child processes are killed when parent exits
// ---------------------------------------------------------------------------

#[cfg(target_os = "windows")]
pub mod job_object {
    use std::ffi::c_void;
    use std::ptr;

    type HANDLE = *mut c_void;

    const JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE: u32 = 0x2000;
    const JOB_OBJECT_EXTENDED_LIMIT_INFORMATION_CLASS: u32 = 9;
    const PROCESS_SET_QUOTA: u32 = 0x0100;
    const PROCESS_TERMINATE: u32 = 0x0001;

    #[repr(C)]
    struct JOBOBJECT_BASIC_LIMIT_INFORMATION {
        per_process_user_time_limit: i64,
        per_job_user_time_limit: i64,
        limit_flags: u32,
        minimum_working_set_size: usize,
        maximum_working_set_size: usize,
        active_process_limit: u32,
        affinity: usize,
        priority_class: u32,
        scheduling_class: u32,
    }

    #[repr(C)]
    struct IO_COUNTERS {
        read_operation_count: u64,
        write_operation_count: u64,
        other_operation_count: u64,
        read_transfer_count: u64,
        write_transfer_count: u64,
        other_transfer_count: u64,
    }

    #[repr(C)]
    struct JOBOBJECT_EXTENDED_LIMIT_INFORMATION {
        basic_limit_information: JOBOBJECT_BASIC_LIMIT_INFORMATION,
        io_info: IO_COUNTERS,
        process_memory_limit: usize,
        job_memory_limit: usize,
        peak_process_memory_used: usize,
        peak_job_memory_used: usize,
    }

    extern "system" {
        fn CreateJobObjectW(lp_job_attributes: *mut c_void, lp_name: *const u16) -> HANDLE;
        fn SetInformationJobObject(
            h_job: HANDLE,
            job_object_information_class: u32,
            lp_job_object_information: *const c_void,
            cb_job_object_information_length: u32,
        ) -> i32;
        fn AssignProcessToJobObject(h_job: HANDLE, h_process: HANDLE) -> i32;
        fn OpenProcess(dw_desired_access: u32, b_inherit_handle: i32, dw_process_id: u32) -> HANDLE;
        fn CloseHandle(h_object: HANDLE) -> i32;
    }

    /// A Windows Job Object that kills all assigned processes when dropped.
    pub struct JobObject {
        handle: HANDLE,
    }

    // SAFETY: The HANDLE is exclusively owned and Windows handles are thread-safe.
    unsafe impl Send for JobObject {}
    unsafe impl Sync for JobObject {}

    impl JobObject {
        /// Create a new Job Object with `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`.
        /// When the last handle to this job is closed (including on parent crash),
        /// all processes assigned to it are terminated.
        pub fn new() -> Option<Self> {
            unsafe {
                let handle = CreateJobObjectW(ptr::null_mut(), ptr::null());
                if handle.is_null() {
                    return None;
                }

                let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
                info.basic_limit_information.limit_flags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;

                let ret = SetInformationJobObject(
                    handle,
                    JOB_OBJECT_EXTENDED_LIMIT_INFORMATION_CLASS,
                    &info as *const _ as *const c_void,
                    std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
                );

                if ret == 0 {
                    CloseHandle(handle);
                    return None;
                }

                Some(Self { handle })
            }
        }

        /// Assign a process (by PID) to this job object.
        pub fn assign_process_by_pid(&self, pid: u32) -> bool {
            unsafe {
                let process_handle = OpenProcess(
                    PROCESS_SET_QUOTA | PROCESS_TERMINATE,
                    0,
                    pid,
                );
                if process_handle.is_null() {
                    return false;
                }
                let ret = AssignProcessToJobObject(self.handle, process_handle);
                CloseHandle(process_handle);
                ret != 0
            }
        }
    }

    impl Drop for JobObject {
        fn drop(&mut self) {
            unsafe {
                CloseHandle(self.handle);
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Data structures
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerConfig {
    pub backend_path: String,
    pub model_path: String,
    #[serde(default = "default_port")]
    pub port: u16,
    #[serde(default = "default_host")]
    pub host: String,
    #[serde(default = "default_gpu_layers")]
    pub gpu_layers: i32,
    #[serde(default = "default_context_size")]
    pub context_size: u32,
    #[serde(default = "default_threads")]
    pub threads: u32,
    #[serde(default = "default_batch_size")]
    pub batch_size: u32,
    #[serde(default)]
    pub flash_attention: bool,
    #[serde(default = "default_true")]
    pub mmap: bool,
    #[serde(default)]
    pub cont_batching: bool,
    #[serde(default = "default_split_mode")]
    pub split_mode: String,
    #[serde(default)]
    pub tensor_split: String,
    #[serde(default = "default_main_gpu")]
    pub main_gpu: i32,
    pub mmproj_path: Option<String>,
    pub chat_template: Option<String>,
    #[serde(default)]
    pub enable_thinking: bool,
    #[serde(default)]
    pub custom_args: Vec<String>,
}

fn default_port() -> u16 {
    8080
}
fn default_host() -> String {
    "127.0.0.1".to_string()
}
fn default_gpu_layers() -> i32 {
    -1
}
fn default_context_size() -> u32 {
    4096
}
fn default_threads() -> u32 {
    8
}
fn default_batch_size() -> u32 {
    512
}
fn default_true() -> bool {
    true
}
fn default_split_mode() -> String {
    "layer".to_string()
}
fn default_main_gpu() -> i32 {
    0
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerStatus {
    pub running: bool,
    pub pid: Option<u32>,
    pub port: u16,
    pub model_name: String,
    pub uptime_seconds: u64,
    pub backend_name: String,
}

impl Default for ServerStatus {
    fn default() -> Self {
        Self {
            running: false,
            pid: None,
            port: 8080,
            model_name: String::new(),
            uptime_seconds: 0,
            backend_name: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackendInfo {
    pub name: String,
    pub path: String,
    pub version: Option<String>,
    pub exists: bool,
}

// ---------------------------------------------------------------------------
// Server state (managed by Tauri)
// ---------------------------------------------------------------------------

#[derive(Clone)]
pub struct ServerState {
    pub process: Arc<Mutex<Option<Child>>>,
    pub status: Arc<Mutex<ServerStatus>>,
    pub log_buffer: Arc<Mutex<VecDeque<String>>>,
    pub watchdog_enabled: Arc<AtomicBool>,
    pub start_time: Arc<Mutex<Option<Instant>>>,
    pub last_config: Arc<Mutex<Option<ServerConfig>>>,
    /// Windows Job Object – child processes assigned here are auto-killed on parent exit
    #[cfg(target_os = "windows")]
    pub job: Arc<Mutex<Option<job_object::JobObject>>>,
}

impl ServerState {
    pub fn new() -> Self {
        #[cfg(target_os = "windows")]
        let job = Arc::new(Mutex::new(job_object::JobObject::new()));

        Self {
            process: Arc::new(Mutex::new(None)),
            status: Arc::new(Mutex::new(ServerStatus::default())),
            log_buffer: Arc::new(Mutex::new(VecDeque::with_capacity(1000))),
            watchdog_enabled: Arc::new(AtomicBool::new(false)),
            start_time: Arc::new(Mutex::new(None)),
            last_config: Arc::new(Mutex::new(None)),
            #[cfg(target_os = "windows")]
            job,
        }
    }

    /// Forcibly stop the child process (synchronous). Used during app exit.
    pub fn kill_child_sync(&self) {
        if let Ok(mut guard) = self.process.lock() {
            if let Some(ref mut child) = *guard {
                let _ = child.start_kill();
            }
            *guard = None;
        }
    }
}

// ---------------------------------------------------------------------------
// Argument builder
// ---------------------------------------------------------------------------

impl ServerConfig {
    /// Convert config into command-line arguments for llama-server.exe
    pub fn to_args(&self) -> Vec<String> {
        let mut args = Vec::new();

        // Model path
        args.push("-m".to_string());
        args.push(self.model_path.clone());

        // Port
        args.push("--port".to_string());
        args.push(self.port.to_string());

        // Host
        args.push("--host".to_string());
        args.push(self.host.clone());

        // GPU layers
        args.push("-ngl".to_string());
        args.push(self.gpu_layers.to_string());

        // Context size
        args.push("-c".to_string());
        args.push(self.context_size.to_string());

        // Threads
        args.push("-t".to_string());
        args.push(self.threads.to_string());

        // Batch size
        args.push("-b".to_string());
        args.push(self.batch_size.to_string());

        // Flash attention
        if self.flash_attention {
            args.push("-fa".to_string());
            args.push("on".to_string());
        }

        // Mmap / mlock: mmap=true means no --mlock; mmap=false means --mlock
        if !self.mmap {
            args.push("--mlock".to_string());
        }

        // Continuous batching
        if self.cont_batching {
            args.push("-cb".to_string());
        }

        // Split mode
        if self.split_mode != "none" && !self.split_mode.is_empty() {
            args.push("--split-mode".to_string());
            args.push(self.split_mode.clone());
        }

        // Tensor split
        if !self.tensor_split.is_empty() {
            args.push("-ts".to_string());
            args.push(self.tensor_split.clone());
        }

        // Main GPU
        if self.main_gpu > 0 {
            args.push("-mg".to_string());
            args.push(self.main_gpu.to_string());
        }

        // Visual model (mmproj)
        if let Some(ref mmproj) = self.mmproj_path {
            if !mmproj.is_empty() {
                args.push("--mmproj".to_string());
                args.push(mmproj.clone());
            }
        }

        // Chat template
        if let Some(ref tmpl) = self.chat_template {
            if !tmpl.is_empty() {
                args.push("--chat-template".to_string());
                args.push(tmpl.clone());
            }
        }

        // Thinking / reasoning
        if self.enable_thinking {
            args.push("--jinja".to_string());
            args.push("--reasoning-format".to_string());
            args.push("deepseek".to_string());
        }

        // Custom args
        for arg in &self.custom_args {
            args.push(arg.clone());
        }

        args
    }

    /// Extract model name from model_path (filename without extension)
    pub fn model_name(&self) -> String {
        std::path::Path::new(&self.model_path)
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("unknown")
            .to_string()
    }

    /// Extract backend name from backend_path
    pub fn backend_name(&self) -> String {
        std::path::Path::new(&self.backend_path)
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("unknown")
            .to_string()
    }
}

// ---------------------------------------------------------------------------
// Process management helpers
// ---------------------------------------------------------------------------

/// Start the llama-server process with the given config
pub async fn start_process(
    app: &AppHandle,
    state: &ServerState,
    config: &ServerConfig,
) -> Result<ServerStatus, String> {
    // Check if already running
    {
        let status = state.status.lock().map_err(|e| e.to_string())?;
        if status.running {
            return Err("Server is already running. Stop it first.".to_string());
        }
    }

    // Verify backend exists
    if !std::path::Path::new(&config.backend_path).exists() {
        return Err(format!(
            "Backend executable not found at: {}. Please download or configure the correct backend path.",
            config.backend_path
        ));
    }

    // Verify model exists
    if !std::path::Path::new(&config.model_path).exists() {
        return Err(format!(
            "Model file not found at: {}. Please check the model path configuration.",
            config.model_path
        ));
    }

    let args = config.to_args();

    let mut server_cmd = Command::new(&config.backend_path);
    server_cmd
        .args(&args)
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped());
    #[cfg(target_os = "windows")]
    server_cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
    let child = server_cmd
        .spawn()
        .map_err(|e| format!("Failed to start server: {}", e))?;

    let pid = child.id().unwrap_or(0);
    let model_name = config.model_name();
    let backend_name = config.backend_name();
    let port = config.port;

    // Store child first
    *state.process.lock().map_err(|e| e.to_string())? = Some(child);

    // Assign child process to Windows Job Object so it dies with the parent
    #[cfg(target_os = "windows")]
    {
        if pid != 0 {
            if let Ok(job_guard) = state.job.lock() {
                if let Some(ref job) = *job_guard {
                    job.assign_process_by_pid(pid);
                }
            }
        }
    }

    // ── Start log reader BEFORE the quick-exit check so logs are captured even on immediate exit ──
    spawn_log_reader(app.clone(), state, pid);

    // Quick-exit detection: wait 800ms then check
    tokio::time::sleep(std::time::Duration::from_millis(800)).await;

    // Extract exit code while holding the lock; guard is dropped at end of block
    let exit_code = {
        let mut guard = state.process.lock().map_err(|e| e.to_string())?;
        if let Some(ref mut child_ref) = *guard {
            match child_ref.try_wait() {
                Ok(Some(exit_status)) => {
                    let code = exit_status.code();
                    *guard = None;
                    Some(code)
                }
                _ => None,
            }
        } else {
            None
        }
    }; // guard dropped here when block ends

    if let Some(code) = exit_code {
        if let Ok(mut s) = state.status.lock() {
            *s = ServerStatus::default();
        }
        if let Ok(mut st) = state.start_time.lock() {
            *st = None;
        }
        // Give log tasks a moment to flush remaining output
        tokio::time::sleep(std::time::Duration::from_millis(200)).await;
        return Err(format!(
            "Server process exited immediately with code {:?}. This may indicate: invalid arguments, missing dependencies (e.g. CUDA runtime), or insufficient GPU memory. Check logs for details.",
            code
        ));
    }

    // Update status
    *state.start_time.lock().map_err(|e| e.to_string())? = Some(Instant::now());
    *state.last_config.lock().map_err(|e| e.to_string())? = Some(config.clone());

    let new_status = ServerStatus {
        running: true,
        pid: Some(pid),
        port,
        model_name: model_name.clone(),
        uptime_seconds: 0,
        backend_name: backend_name.clone(),
    };
    *state.status.lock().map_err(|e| e.to_string())? = new_status.clone();

    // Log reader already spawned above

    // Emit status change event
    let _ = app.emit("server-status-changed", &new_status);

    Ok(new_status)
}

/// Stop the running server process
pub async fn stop_process(
    app: &AppHandle,
    state: &ServerState,
) -> Result<(), String> {
    // Take the child out of the mutex so we can await without holding the lock
    let child_opt = {
        let mut process_guard = state.process.lock().map_err(|e| e.to_string())?;
        process_guard.take()
    }; // process_guard is dropped here

    if let Some(mut child) = child_opt {
        // On Windows, kill() sends SIGTERM/SIGKILL
        child.kill().await.map_err(|e| format!("Failed to kill server: {}", e))?;

        // Wait for exit to clean up
        let _ = child.wait().await;
    } else {
        // No child reference — try to kill by PID (for externally-attached processes)
        let pid_opt = {
            let status = state.status.lock().map_err(|e| e.to_string())?;
            status.pid
        };
        if let Some(pid) = pid_opt {
            #[cfg(target_os = "windows")]
            {
                let _ = std::process::Command::new("taskkill")
                    .args(["/PID", &pid.to_string(), "/F"])
                    .creation_flags(0x08000000)
                    .output();
            }
            #[cfg(not(target_os = "windows"))]
            {
                let _ = std::process::Command::new("kill")
                    .arg(pid.to_string())
                    .output();
            }
        }
    }

    // Reset status
    let mut status = state.status.lock().map_err(|e| e.to_string())?;
    *status = ServerStatus {
        running: false,
        pid: None,
        port: status.port,
        model_name: String::new(),
        uptime_seconds: 0,
        backend_name: String::new(),
    };

    // Reset start time
    *state.start_time.lock().map_err(|e| e.to_string())? = None;

    // Emit status change event
    let _ = app.emit("server-status-changed", &*status);

    Ok(())
}

/// Get the current server status, updating uptime if running
pub fn get_status(state: &ServerState) -> ServerStatus {
    let mut status = match state.status.lock() {
        Ok(s) => s.clone(),
        Err(_) => ServerStatus::default(),
    };

    if status.running {
        if let Ok(start_time_guard) = state.start_time.lock() {
            if let Some(start) = *start_time_guard {
                status.uptime_seconds = start.elapsed().as_secs();
            }
        }
    }

    status
}

/// Check if the server process is still alive
pub fn is_process_alive(state: &ServerState) -> bool {
    if let Ok(mut guard) = state.process.lock() {
        if let Some(ref mut child) = *guard {
            // Try non-blocking check
            match child.try_wait() {
                Ok(Some(_status)) => false, // Process exited
                Ok(None) => true,           // Still running
                Err(_) => false,            // Error accessing process
            }
        } else {
            false
        }
    } else {
        false
    }
}

/// Mark process as dead (called by watchdog or log reader when process exits)
pub fn mark_process_dead(app: &AppHandle, state: &ServerState, exit_code: Option<i32>) {
    if let Ok(mut guard) = state.process.lock() {
        *guard = None;
    }
    if let Ok(mut status) = state.status.lock() {
        *status = ServerStatus {
            running: false,
            pid: None,
            port: status.port,
            model_name: String::new(),
            uptime_seconds: 0,
            backend_name: String::new(),
        };
        let _ = app.emit("server-status-changed", &*status);
    }
    if let Ok(mut start_guard) = state.start_time.lock() {
        *start_guard = None;
    }

    // Emit crash event
    let msg = match exit_code {
        Some(code) => format!("Server process exited with code {}", code),
        None => "Server process exited unexpectedly".to_string(),
    };
    let _ = app.emit("server-crashed", &msg);
}

// ---------------------------------------------------------------------------
// Log streaming
// ---------------------------------------------------------------------------

/// Spawn async tasks to read stdout and stderr
fn spawn_log_reader(app: AppHandle, state: &ServerState, pid: u32) {
    use tokio::io::{AsyncBufReadExt, BufReader};

    let process_arc = state.process.clone();
    let state_for_stdout = (app.clone(), state.log_buffer.clone());

    // Take stdout
    {
        let mut guard = process_arc.lock().unwrap();
        if let Some(ref mut child) = *guard {
            if let Some(stdout) = child.stdout.take() {
                let app = state_for_stdout.0.clone();
                let log_buffer = state_for_stdout.1.clone();
                tokio::spawn(async move {
                    let reader = BufReader::new(stdout);
                    let mut lines = reader.lines();
                    while let Ok(Some(line)) = lines.next_line().await {
                        push_log_static(&app, &log_buffer, format!("[stdout] {}", line));
                    }
                });
            }
        }
    }

    // Take stderr
    {
        let mut guard = process_arc.lock().unwrap();
        if let Some(ref mut child) = *guard {
            if let Some(stderr) = child.stderr.take() {
                let app = app.clone();
                let log_buffer = state.log_buffer.clone();
                tokio::spawn(async move {
                    let reader = BufReader::new(stderr);
                    let mut lines = reader.lines();
                    while let Ok(Some(line)) = lines.next_line().await {
                        push_log_static(&app, &log_buffer, format!("[stderr] {}", line));
                    }
                });
            }
        }
    }

    // Spawn a watcher that detects when the process exits
    {
        let app = app.clone();
        let process_arc = state.process.clone();
        let status_arc = state.status.clone();
        let start_time_arc = state.start_time.clone();
        let log_buffer_arc = state.log_buffer.clone();

        tokio::spawn(async move {
            // Wait a bit for the process to be fully registered
            tokio::time::sleep(std::time::Duration::from_millis(500)).await;

            // Poll for process exit
            loop {
                tokio::time::sleep(std::time::Duration::from_secs(1)).await;

                let mut guard = match process_arc.lock() {
                    Ok(g) => g,
                    Err(_) => break,
                };

                if let Some(ref mut child) = *guard {
                    match child.try_wait() {
                        Ok(Some(exit_status)) => {
                            let code = exit_status.code();
                            push_log_static(
                                &app,
                                &log_buffer_arc,
                                format!(
                                    "[system] Server process (PID {}) exited with code {:?}",
                                    pid, code
                                ),
                            );

                            // Clean up process
                            *guard = None;
                            drop(guard);

                            // Reset status
                            if let Ok(mut status) = status_arc.lock() {
                                *status = ServerStatus {
                                    running: false,
                                    pid: None,
                                    port: status.port,
                                    model_name: String::new(),
                                    uptime_seconds: 0,
                                    backend_name: String::new(),
                                };
                                let _ = app.emit("server-status-changed", &*status);
                            }
                            if let Ok(mut st) = start_time_arc.lock() {
                                *st = None;
                            }

                            let msg = match code {
                                Some(c) => format!("Server process exited with code {}", c),
                                None => "Server process exited unexpectedly".to_string(),
                            };
                            let _ = app.emit("server-crashed", &msg);
                            break;
                        }
                        Ok(None) => {
                            // Still running, continue
                        }
                        Err(_) => {
                            // Can't check, assume dead
                            *guard = None;
                            drop(guard);

                            if let Ok(mut status) = status_arc.lock() {
                                *status = ServerStatus {
                                    running: false,
                                    pid: None,
                                    port: status.port,
                                    model_name: String::new(),
                                    uptime_seconds: 0,
                                    backend_name: String::new(),
                                };
                                let _ = app.emit("server-status-changed", &*status);
                            }
                            if let Ok(mut st) = start_time_arc.lock() {
                                *st = None;
                            }
                            let _ = app.emit(
                                "server-crashed",
                                "Server process could not be monitored",
                            );
                            break;
                        }
                    }
                } else {
                    // No process reference, stop watching
                    break;
                }
            }
        });
    }
}

/// Static-friendly version of push_log (works with Arc references)
fn push_log_static(
    app: &AppHandle,
    log_buffer: &Arc<Mutex<VecDeque<String>>>,
    line: String,
) {
    let _ = app.emit("server-log", &line);
    if let Ok(mut buf) = log_buffer.lock() {
        if buf.len() >= 1000 {
            buf.pop_front();
        }
        buf.push_back(line);
    }
}

/// Get the last N log lines
pub fn get_log_lines(state: &ServerState, n: usize) -> Vec<String> {
    match state.log_buffer.lock() {
        Ok(buf) => buf.iter().rev().take(n).cloned().collect::<Vec<_>>().into_iter().rev().collect(),
        Err(_) => Vec::new(),
    }
}

// ---------------------------------------------------------------------------
// Detect running server (reconnect)
// ---------------------------------------------------------------------------

/// Detect if a llama-server is already running on the given port.
/// Returns ServerStatus if a healthy endpoint is found.
pub async fn detect_running_server(port: u16) -> Result<Option<ServerStatus>, String> {
    let url = format!("http://127.0.0.1:{}/health", port);
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(2))
        .build()
        .map_err(|e| e.to_string())?;

    match client.get(&url).send().await {
        Ok(resp) if resp.status().is_success() => {
            let sys = sysinfo::System::new_all();
            let pid = sys
                .processes()
                .values()
                .find(|p| {
                    p.name()
                        .to_str()
                        .map(|n| n.to_lowercase().contains("llama-server"))
                        .unwrap_or(false)
                })
                .map(|p| p.pid().as_u32());

            Ok(Some(ServerStatus {
                running: true,
                pid,
                port,
                model_name: "外部进程".to_string(),
                uptime_seconds: 0,
                backend_name: "未知".to_string(),
            }))
        }
        _ => Ok(None),
    }
}

/// Attach a detected external server process into the managed ServerState
/// so that it can be stopped later via stop_process.
pub fn attach_running_server(
    app: &AppHandle,
    state: &ServerState,
    detected: ServerStatus,
) -> Result<ServerStatus, String> {
    *state.status.lock().map_err(|e| e.to_string())? = detected.clone();
    *state.start_time.lock().map_err(|e| e.to_string())? = Some(Instant::now());
    let _ = app.emit("server-status-changed", &detected);
    Ok(detected)
}

// ---------------------------------------------------------------------------
// Backend version check
// ---------------------------------------------------------------------------

/// Check the version of a backend executable by running it with --version
pub async fn check_backend_version(path: String) -> Option<String> {
    if !std::path::Path::new(&path).exists() {
        return None;
    }

    let mut ver_cmd = Command::new(&path);
    ver_cmd.arg("--version");
    #[cfg(target_os = "windows")]
    ver_cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
    let output = ver_cmd.output().await.ok()?;

    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).to_string();

    // Combine stdout and stderr since version info may be in either
    let combined = format!("{}{}", stdout, stderr);

    // Try to extract version number
    let version = combined
        .lines()
        .find(|l| l.contains("version") || l.contains("Version") || l.contains("llama.cpp"))
        .map(|l| l.trim().to_string())
        .or_else(|| combined.lines().next().map(|l| l.trim().to_string()));

    version
}

/// Get information about a backend executable
pub async fn get_backend_info(name: &str, path: &str) -> BackendInfo {
    let exists = std::path::Path::new(path).exists();
    let version = if exists {
        check_backend_version(path.to_string()).await
    } else {
        None
    };

    BackendInfo {
        name: name.to_string(),
        path: path.to_string(),
        version,
        exists,
    }
}
