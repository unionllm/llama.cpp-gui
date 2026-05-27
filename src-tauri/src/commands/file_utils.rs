use std::fs;
use std::path::Path;
use base64::Engine;

/// Read a file from disk and return its contents as a base64-encoded string.
/// The returned string includes the data URI prefix for images (e.g., "data:image/png;base64,...").
#[tauri::command]
pub fn read_file_as_base64(path: String) -> Result<String, String> {
    let p = Path::new(&path);
    if !p.exists() {
        return Err(format!("文件不存在: {}", path));
    }

    let data = fs::read(p).map_err(|e| format!("读取文件失败: {}", e))?;

    // Infer MIME type from extension
    let mime = match p.extension().and_then(|e| e.to_str()).unwrap_or("") {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "bmp" => "image/bmp",
        "svg" => "image/svg+xml",
        "pdf" => "application/pdf",
        "txt" | "md" | "json" | "js" | "ts" | "py" | "rs" | "go" | "java" | "c" | "cpp" | "h" | "yaml" | "yml" | "toml" | "xml" | "html" | "css" | "sh" | "bat" | "ps1" => "text/plain",
        _ => "application/octet-stream",
    };

    let encoded = base64::engine::general_purpose::STANDARD.encode(&data);
    Ok(format!("data:{};base64,{}", mime, encoded))
}

/// Read a text file from disk and return its content as a string.
#[tauri::command]
pub fn read_text_file(path: String) -> Result<String, String> {
    let p = Path::new(&path);
    if !p.exists() {
        return Err(format!("文件不存在: {}", path));
    }
    fs::read_to_string(p).map_err(|e| format!("读取文本文件失败: {}", e))
}
