// 隐藏控制台窗口（Windows release 模式）
#![cfg_attr(all(target_os = "windows", not(debug_assertions)), windows_subsystem = "windows")]

use clap::Parser;
use std::process;

/// UnioLLM - 本地大模型桌面客户端
#[derive(Parser, Debug)]
#[command(
    name = "uniollm",
    about = "UnioLLM - 本地大模型桌面客户端",
    version
)]
struct Cli {
    /// 无界面模式（Headless）
    #[arg(long = "no-gui")]
    no_gui: bool,

    /// 指定模型文件路径
    #[arg(long, value_name = "PATH")]
    model: Option<String>,

    /// 服务器监听端口（默认 8080）
    #[arg(long, default_value = "8080", value_name = "PORT")]
    port: u16,

    /// 服务器绑定地址（默认 127.0.0.1）
    #[arg(long, default_value = "127.0.0.1", value_name = "HOST")]
    host: String,

    /// GPU 层数（-1 表示全部使用 GPU）
    #[arg(long, value_name = "N")]
    gpu_layers: Option<i32>,

    /// 上下文长度（默认 4096）
    #[arg(long, value_name = "N")]
    context_size: Option<u32>,
}

fn main() {
    let cli = Cli::parse();

    if cli.no_gui {
        run_headless(cli);
    } else {
        // GUI 模式：隐藏控制台（仅 Windows release）
        #[cfg(all(target_os = "windows", not(debug_assertions)))]
        windows_hide_console();
        uniollm_lib::run();
    }
}

#[cfg(all(target_os = "windows", not(debug_assertions)))]
fn windows_hide_console() {
    // 通过 FreeConsole 隐藏控制台（需要 Windows API）
    // 此处留作扩展，实际通过 tauri.conf.json windows_subsystem 控制
}

fn run_headless(cli: Cli) {
    println!("╔══════════════════════════════════════════╗");
    println!("║         UnioLLM - Headless 模式         ║");
    println!("╚══════════════════════════════════════════╝");
    println!();

    // 确定模型路径
    let model_path = if let Some(ref path) = cli.model {
        if !std::path::Path::new(path).exists() {
            eprintln!("错误：模型文件不存在: {}", path);
            process::exit(1);
        }
        path.clone()
    } else {
        // 交互式选择模型
        match interactive_select_model() {
            Some(p) => p,
            None => {
                eprintln!("未选择模型，退出。");
                process::exit(1);
            }
        }
    };

    println!("模型路径 : {}", model_path);
    println!("监听地址 : {}:{}", cli.host, cli.port);
    if let Some(gl) = cli.gpu_layers {
        println!("GPU 层数 : {}", gl);
    }
    if let Some(cs) = cli.context_size {
        println!("上下文长度: {}", cs);
    }
    println!();

    // 构建服务器启动参数
    let server_args = build_server_args(&model_path, &cli);

    // 启动 llama.cpp 服务器进程
    println!("正在启动服务器...");
    match start_headless_server(&server_args) {
        Ok(mut child) => {
            println!("服务器已启动！");
            println!("API 地址: http://{}:{}", cli.host, cli.port);
            println!("按 Ctrl+C 停止服务器\n");

            // 注册 Ctrl+C 信号处理
            ctrlc_handler();

            // 等待子进程退出
            match child.wait() {
                Ok(status) => {
                    println!("\n服务器已退出，状态码: {:?}", status.code());
                }
                Err(e) => {
                    eprintln!("等待服务器进程失败: {}", e);
                    process::exit(1);
                }
            }
        }
        Err(e) => {
            eprintln!("启动服务器失败: {}", e);
            eprintln!("请确保 llama-server 或 llama.cpp 已安装。");
            process::exit(1);
        }
    }
}

/// 构建服务器启动参数
fn build_server_args(model_path: &str, cli: &Cli) -> Vec<String> {
    let mut args = vec![
        "--model".to_string(),
        model_path.to_string(),
        "--host".to_string(),
        cli.host.clone(),
        "--port".to_string(),
        cli.port.to_string(),
    ];

    if let Some(gl) = cli.gpu_layers {
        args.push("--n-gpu-layers".to_string());
        args.push(gl.to_string());
    }

    if let Some(cs) = cli.context_size {
        args.push("--ctx-size".to_string());
        args.push(cs.to_string());
    }

    args
}

/// 尝试启动 llama-server 进程
fn start_headless_server(args: &[String]) -> Result<std::process::Child, String> {
    // 尝试多个可能的二进制名称
    let candidates = ["llama-server", "llama.cpp/server", "server"];

    for candidate in &candidates {
        let result = std::process::Command::new(candidate)
            .args(args)
            .spawn();
        if let Ok(child) = result {
            return Ok(child);
        }
    }

    // 回退：尝试从应用目录查找
    let exe_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|p| p.to_path_buf()));

    if let Some(dir) = exe_dir {
        for name in &["llama-server", "llama-server.exe"] {
            let path = dir.join(name);
            if path.exists() {
                return std::process::Command::new(&path)
                    .args(args)
                    .spawn()
                    .map_err(|e| format!("启动 {} 失败: {}", path.display(), e));
            }
        }
    }

    Err("找不到 llama-server 可执行文件。\n请安装 llama.cpp 并确保 llama-server 在 PATH 中。".to_string())
}

/// 扫描常见模型目录，列出 .gguf 文件供用户选择
fn interactive_select_model() -> Option<String> {
    let home = dirs_home();
    let search_dirs = [
        home.clone().map(|h| h.join("models")),
        home.clone().map(|h| h.join(".cache").join("llama")),
        Some(std::path::PathBuf::from("./models")),
    ];

    let mut models: Vec<std::path::PathBuf> = Vec::new();

    for dir in search_dirs.iter().flatten() {
        if dir.exists() {
            if let Ok(entries) = std::fs::read_dir(dir) {
                for entry in entries.flatten() {
                    let path = entry.path();
                    if path.extension().and_then(|e| e.to_str()) == Some("gguf") {
                        models.push(path);
                    }
                }
            }
        }
    }

    if models.is_empty() {
        println!("未找到 .gguf 模型文件。");
        println!("请使用 --model <path> 参数指定模型路径。");
        return None;
    }

    println!("发现以下模型文件：");
    for (i, model) in models.iter().enumerate() {
        println!("  [{}] {}", i + 1, model.display());
    }
    println!("  [0] 手动输入路径");
    println!();
    print!("请选择 (1-{}): ", models.len());

    use std::io::Write;
    std::io::stdout().flush().ok();

    let mut input = String::new();
    std::io::stdin().read_line(&mut input).ok();
    let input = input.trim();

    if input == "0" {
        print!("请输入模型路径: ");
        std::io::stdout().flush().ok();
        let mut path = String::new();
        std::io::stdin().read_line(&mut path).ok();
        let path = path.trim().to_string();
        if path.is_empty() {
            return None;
        }
        return Some(path);
    }

    if let Ok(n) = input.parse::<usize>() {
        if n >= 1 && n <= models.len() {
            return models[n - 1].to_str().map(|s| s.to_string());
        }
    }

    None
}

/// 获取用户主目录
fn dirs_home() -> Option<std::path::PathBuf> {
    std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .ok()
        .map(std::path::PathBuf::from)
}

/// 注册 Ctrl+C 处理（优雅退出）
fn ctrlc_handler() {
    // 在 Unix 系统上可以用 signal 处理；
    // 这里用跨平台的简单方案：依赖默认的 SIGINT 行为
    // 子进程在父进程退出时也会收到信号
}
