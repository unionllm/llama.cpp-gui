mod commands;
mod services;

use commands::voice::VoiceRecordingState;
use commands::environment::BackendDownloadState;
use services::server_process::ServerState;
use services::watchdog;
use std::sync::Mutex;
use tauri::Manager;
use tauri::RunEvent;
use tauri::Emitter;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{TrayIcon, TrayIconBuilder, TrayIconEvent, MouseButton, MouseButtonState};

struct TrayState(Mutex<Option<TrayIcon>>);

fn setup_tray(app: &tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let show = MenuItem::with_id(app, "show", "Show Window", true, None::<&str>)?;
    let sep1 = PredefinedMenuItem::separator(app)?;
    let start = MenuItem::with_id(app, "start", "Start", true, None::<&str>)?;
    let stop = MenuItem::with_id(app, "stop", "Stop", true, None::<&str>)?;
    let restart = MenuItem::with_id(app, "restart", "Restart", true, None::<&str>)?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;

    let menu = Menu::with_items(app, &[&show, &sep1, &start, &stop, &restart, &sep2, &quit])?;

    let tray = TrayIconBuilder::new()
        .menu(&menu)
        .tooltip("UnioLLM")
        .icon(app.default_window_icon().unwrap().clone())
        .on_menu_event(|app, event| {
            match event.id.as_ref() {
                "show" => {
                    if let Some(window) = app.get_webview_window("main") {
                        let _ = window.unminimize();
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                }
                "start" => {
                    let _ = app.emit("tray-action", "start");
                    if let Some(window) = app.get_webview_window("main") {
                        let _ = window.unminimize();
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                }
                "stop" => {
                    let app_clone = app.clone();
                    let state = app.state::<ServerState>().inner().clone();
                    tauri::async_runtime::spawn(async move {
                        let _ = services::server_process::stop_process(&app_clone, &state).await;
                    });
                }
                "restart" => {
                    let _ = app.emit("tray-action", "restart");
                    if let Some(window) = app.get_webview_window("main") {
                        let _ = window.unminimize();
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                }
                "quit" => {
                    let _ = app.emit("tray-action", "quit");
                    if let Some(window) = app.get_webview_window("main") {
                        let _ = window.unminimize();
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                }
                _ => {}
            }
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
        })
        .build(app)?;

    app.manage(TrayState(Mutex::new(Some(tray))));
    Ok(())
}

#[tauri::command]
fn update_tray_menu(app: tauri::AppHandle, lang: String) -> Result<(), String> {
    let (show_text, start_text, stop_text, restart_text, quit_text): (&str, &str, &str, &str, &str) = if lang == "zh-CN" {
        ("打开主界面", "启动", "停止", "重启", "退出")
    } else {
        ("Show Window", "Start", "Stop", "Restart", "Quit")
    };

    let show = MenuItem::with_id(&app, "show", show_text, true, None::<&str>).map_err(|e| e.to_string())?;
    let sep1 = PredefinedMenuItem::separator(&app).map_err(|e| e.to_string())?;
    let start = MenuItem::with_id(&app, "start", start_text, true, None::<&str>).map_err(|e| e.to_string())?;
    let stop = MenuItem::with_id(&app, "stop", stop_text, true, None::<&str>).map_err(|e| e.to_string())?;
    let restart = MenuItem::with_id(&app, "restart", restart_text, true, None::<&str>).map_err(|e| e.to_string())?;
    let sep2 = PredefinedMenuItem::separator(&app).map_err(|e| e.to_string())?;
    let quit = MenuItem::with_id(&app, "quit", quit_text, true, None::<&str>).map_err(|e| e.to_string())?;

    let menu = Menu::with_items(&app, &[&show, &sep1, &start, &stop, &restart, &sep2, &quit])
        .map_err(|e| e.to_string())?;

    if let Some(state) = app.try_state::<TrayState>() {
        if let Ok(guard) = state.0.lock() {
            if let Some(ref tray) = *guard {
                let _ = tray.set_menu(Some(menu));
            }
        }
    }
    Ok(())
}

#[tauri::command]
fn exit_app(app: tauri::AppHandle) {
    // Kill child server process before exiting
    if let Some(state) = app.try_state::<ServerState>() {
        state.kill_child_sync();
    }
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let server_state = ServerState::new();

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(commands::download::DownloadState::default())
        .manage(BackendDownloadState::new())
        .manage(commands::gpu::GpuState::new())
        .manage(server_state)
        .manage(VoiceRecordingState::new())
        .setup(|app| {
            // Start the watchdog background task
            let handle = app.handle().clone();
            let state = app.state::<ServerState>().inner().clone();
            watchdog::start_watchdog(handle, state, None);

            // Setup system tray
            setup_tray(app)?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // App
            exit_app,
            update_tray_menu,
            // Config
            commands::config::get_settings,
            commands::config::save_settings,
            commands::config::reset_settings,
            commands::config::get_model_profile,
            commands::config::save_model_profile,
            commands::config::get_all_profiles,
            // Server
            commands::server::start_server,
            commands::server::stop_server,
            commands::server::restart_server,
            commands::server::get_server_status,
            commands::server::get_available_backends,
            commands::server::check_backend_version_cmd,
            commands::server::get_server_logs,
            commands::server::set_watchdog,
            commands::server::get_watchdog_status,
            commands::server::download_backend,
            commands::server::is_server_running,
            commands::server::detect_running_server_cmd,
            commands::server::get_running_model_info,
            // File Utils
            commands::file_utils::read_file_as_base64,
            commands::file_utils::read_text_file,
            // Models
            commands::models::scan_models,
            commands::models::get_model_info,
            commands::models::detect_mmproj,
            // GPU
            commands::gpu::get_gpu_info,
            commands::gpu::start_gpu_monitor,
            commands::gpu::stop_gpu_monitor,
            // System Monitor
            commands::system_monitor::get_system_info,
            // Download
            commands::download::search_hf_models,
            commands::download::get_hf_model_files,
            commands::download::search_modelscope_models,
            commands::download::get_modelscope_model_files,
            commands::download::start_download,
            commands::download::pause_download,
            commands::download::resume_download,
            commands::download::cancel_download,
            commands::download::get_download_tasks,
            // Search
            commands::search::web_search,
            commands::search::format_search_context,
            // Voice
            commands::voice::get_voice_status,
            commands::voice::start_recording,
            commands::voice::stop_recording,
            commands::voice::speak_text,
            commands::voice::stop_speaking,
            commands::voice::check_voice_dependencies,
            // Environment
            commands::environment::check_environment,
            commands::environment::get_latest_llama_release,
            commands::environment::download_llama_cpp,
            commands::environment::get_backend_branches,
            commands::environment::get_branch_release,
            commands::environment::detect_cuda_libs,
            commands::environment::copy_cuda_libs,
            commands::environment::detect_system_cuda_version,
            commands::environment::cancel_backend_download,
            commands::environment::pause_backend_download,
            // Updater
            commands::updater::check_for_updates,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app_handle, event| {
            if let RunEvent::Exit = event {
                // Ensure child server process is killed when the app exits
                if let Some(state) = app_handle.try_state::<ServerState>() {
                    state.kill_child_sync();
                }
            }
        });
}
