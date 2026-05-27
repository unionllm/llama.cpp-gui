use crate::services::server_process::{
    start_process, ServerState,
};
use std::sync::atomic::Ordering;
use std::time::Duration;
use tauri::{AppHandle, Emitter};

/// Default watchdog restart delay in seconds
const DEFAULT_RESTART_DELAY_SECS: u64 = 5;

/// Start the watchdog background task.
///
/// The watchdog periodically checks whether the server process is still alive.
/// If the process has exited and watchdog is enabled, it will attempt to
/// restart the server after a configurable delay.
pub fn start_watchdog(app: AppHandle, state: ServerState, restart_delay_secs: Option<u64>) {
    let delay = restart_delay_secs.unwrap_or(DEFAULT_RESTART_DELAY_SECS);

    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(Duration::from_secs(3)).await;

            // Check if watchdog is enabled
            if !state.watchdog_enabled.load(Ordering::Relaxed) {
                continue;
            }

            // Check if the server is supposed to be running
            let should_be_running = {
                let status = match state.status.lock() {
                    Ok(s) => s.clone(),
                    Err(_) => continue,
                };
                status.running
            };

            if !should_be_running {
                // Server is not expected to be running, check if we have a last_config
                // meaning the server was previously running and crashed
                let has_last_config = {
                    match state.last_config.lock() {
                        Ok(guard) => guard.is_some(),
                        Err(_) => false,
                    }
                };

                if has_last_config {
                    // Server crashed while watchdog is on - attempt restart
                    let _ = app.emit(
                        "server-watchdog",
                        format!(
                            "Server process died. Restarting in {} seconds...",
                            delay
                        ),
                    );

                    tokio::time::sleep(Duration::from_secs(delay)).await;

                    // Re-check watchdog is still enabled after delay
                    if !state.watchdog_enabled.load(Ordering::Relaxed) {
                        continue;
                    }

                    let config = {
                        match state.last_config.lock() {
                            Ok(guard) => guard.clone(),
                            Err(_) => continue,
                        }
                    };

                    if let Some(cfg) = config {
                        match start_process(&app, &state, &cfg).await {
                            Ok(status) => {
                                let _ = app.emit(
                                    "server-watchdog",
                                    format!(
                                        "Server restarted successfully (PID: {:?})",
                                        status.pid
                                    ),
                                );
                            }
                            Err(e) => {
                                let _ = app.emit(
                                    "server-watchdog",
                                    format!("Failed to restart server: {}", e),
                                );
                                // Clear last_config to avoid infinite restart loop
                                if let Ok(mut guard) = state.last_config.lock() {
                                    *guard = None;
                                }
                            }
                        }
                    }
                }
            } else {
                // Server is supposed to be running - verify it's actually alive
                let alive = crate::services::server_process::is_process_alive(&state);
                if !alive {
                    // Process is dead but status says running - update status
                    crate::services::server_process::mark_process_dead(&app, &state, None);

                    let _ = app.emit(
                        "server-watchdog",
                        "Server process died unexpectedly. Will attempt restart...",
                    );
                }
            }
        }
    });
}

/// Enable or disable the watchdog
pub fn set_watchdog_enabled(state: &ServerState, enabled: bool) {
    state.watchdog_enabled.store(enabled, Ordering::Relaxed);
}

/// Get the current watchdog enabled state
pub fn is_watchdog_enabled(state: &ServerState) -> bool {
    state.watchdog_enabled.load(Ordering::Relaxed)
}
