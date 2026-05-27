use chrono::{DateTime, Local};
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::{BufReader, Read};
use std::path::Path;
use std::time::SystemTime;

// ─── 数据结构 ───────────────────────────────────────────────

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ModelInfo {
    pub path: String,
    pub filename: String,
    pub size_bytes: u64,
    pub size_display: String,          // "4.5 GB" 格式
    pub quantization: Option<String>,  // "Q4_K_M" 等
    pub parameters: Option<String>,    // "7B" 等
    pub architecture: Option<String>,  // "llama", "qwen2" 等
    pub has_mmproj: bool,              // 是否有配套视觉模型
    pub modified_time: String,         // 最后修改时间
}

/// GGUF 文件头部解析出的元数据
#[derive(Debug, Default)]
struct GgufMetadata {
    architecture: Option<String>,
    name: Option<String>,
    quantization_version: Option<String>,
}

// ─── GGUF 常量 ──────────────────────────────────────────────

const GGUF_MAGIC: u32 = 0x46475547; // "GGUF" little-endian

const GGUF_TYPE_UINT8: u32 = 0;
const GGUF_TYPE_INT8: u32 = 1;
const GGUF_TYPE_UINT16: u32 = 2;
const GGUF_TYPE_INT16: u32 = 3;
const GGUF_TYPE_UINT32: u32 = 4;
const GGUF_TYPE_INT32: u32 = 5;
const GGUF_TYPE_FLOAT32: u32 = 6;
const GGUF_TYPE_BOOL: u32 = 7;
const GGUF_TYPE_STRING: u32 = 8;
const GGUF_TYPE_ARRAY: u32 = 9;
const GGUF_TYPE_UINT64: u32 = 10;
const GGUF_TYPE_INT64: u32 = 11;
const GGUF_TYPE_FLOAT64: u32 = 12;

/// 最多读取的 metadata KV 数量（防止畸形文件导致死循环）
const MAX_METADATA_PAIRS: u64 = 10000;
/// 单个字符串最大长度（1 MiB）
const MAX_STRING_LEN: u64 = 1024 * 1024;

// ─── GGUF 二进制读取辅助 ────────────────────────────────────

fn read_u8(reader: &mut impl Read) -> Result<u8, String> {
    let mut buf = [0u8; 1];
    reader
        .read_exact(&mut buf)
        .map_err(|e| format!("读取 u8 失败: {}", e))?;
    Ok(buf[0])
}

fn read_u16_le(reader: &mut impl Read) -> Result<u16, String> {
    let mut buf = [0u8; 2];
    reader
        .read_exact(&mut buf)
        .map_err(|e| format!("读取 u16 失败: {}", e))?;
    Ok(u16::from_le_bytes(buf))
}

fn read_u32_le(reader: &mut impl Read) -> Result<u32, String> {
    let mut buf = [0u8; 4];
    reader
        .read_exact(&mut buf)
        .map_err(|e| format!("读取 u32 失败: {}", e))?;
    Ok(u32::from_le_bytes(buf))
}

fn read_u64_le(reader: &mut impl Read) -> Result<u64, String> {
    let mut buf = [0u8; 8];
    reader
        .read_exact(&mut buf)
        .map_err(|e| format!("读取 u64 失败: {}", e))?;
    Ok(u64::from_le_bytes(buf))
}

fn read_f32_le(reader: &mut impl Read) -> Result<f32, String> {
    let mut buf = [0u8; 4];
    reader
        .read_exact(&mut buf)
        .map_err(|e| format!("读取 f32 失败: {}", e))?;
    Ok(f32::from_le_bytes(buf))
}

fn read_f64_le(reader: &mut impl Read) -> Result<f64, String> {
    let mut buf = [0u8; 8];
    reader
        .read_exact(&mut buf)
        .map_err(|e| format!("读取 f64 失败: {}", e))?;
    Ok(f64::from_le_bytes(buf))
}

/// 读取 GGUF 格式字符串
fn read_gguf_string(reader: &mut impl Read) -> Result<String, String> {
    let len = read_u64_le(reader)?;
    if len > MAX_STRING_LEN {
        return Err(format!("字符串长度 {} 超过限制", len));
    }
    let mut buf = vec![0u8; len as usize];
    reader
        .read_exact(&mut buf)
        .map_err(|e| format!("读取字符串内容失败: {}", e))?;
    String::from_utf8(buf).map_err(|e| format!("字符串 UTF-8 解码失败: {}", e))
}

/// 跳过指定类型的值
fn skip_value(reader: &mut impl Read, value_type: u32) -> Result<(), String> {
    match value_type {
        GGUF_TYPE_UINT8 | GGUF_TYPE_INT8 | GGUF_TYPE_BOOL => {
            read_u8(reader)?;
        }
        GGUF_TYPE_UINT16 | GGUF_TYPE_INT16 => {
            read_u16_le(reader)?;
        }
        GGUF_TYPE_UINT32 | GGUF_TYPE_INT32 => {
            read_u32_le(reader)?;
        }
        GGUF_TYPE_FLOAT32 => {
            read_f32_le(reader)?;
        }
        GGUF_TYPE_STRING => {
            read_gguf_string(reader)?;
        }
        GGUF_TYPE_UINT64 | GGUF_TYPE_INT64 => {
            read_u64_le(reader)?;
        }
        GGUF_TYPE_FLOAT64 => {
            read_f64_le(reader)?;
        }
        GGUF_TYPE_ARRAY => {
            let elem_type = read_u32_le(reader)?;
            let len = read_u64_le(reader)?;
            if len > MAX_METADATA_PAIRS {
                return Err(format!("数组长度 {} 超过限制", len));
            }
            for _ in 0..len {
                skip_value(reader, elem_type)?;
            }
        }
        _ => return Err(format!("未知 GGUF 元数据类型: {}", value_type)),
    }
    Ok(())
}

// ─── GGUF 元数据解析 ────────────────────────────────────────

/// 从 GGUF 文件头部解析元数据
fn parse_gguf_metadata(file_path: &Path) -> Result<GgufMetadata, String> {
    let file = fs::File::open(file_path).map_err(|e| format!("打开文件失败: {}", e))?;
    let mut reader = BufReader::new(file);

    // 1. 魔数验证
    let magic = read_u32_le(&mut reader)?;
    if magic != GGUF_MAGIC {
        return Err(format!(
            "无效的 GGUF 魔数: 0x{:08X} (期望 0x{:08X})",
            magic, GGUF_MAGIC
        ));
    }

    // 2. 版本号
    let version = read_u32_le(&mut reader)?;
    if version < 2 || version > 3 {
        return Err(format!("不支持的 GGUF 版本: {}", version));
    }

    // 3. 张量数量
    let _tensor_count = read_u64_le(&mut reader)?;

    // 4. 元数据 KV 数量
    let metadata_kv_count = read_u64_le(&mut reader)?;
    if metadata_kv_count > MAX_METADATA_PAIRS {
        return Err(format!(
            "元数据 KV 数量 {} 超过限制",
            metadata_kv_count
        ));
    }

    // 5. 遍历元数据 KV 对，提取关键字段
    let mut result = GgufMetadata::default();

    for _ in 0..metadata_kv_count {
        let key = read_gguf_string(&mut reader)?;
        let value_type = read_u32_le(&mut reader)?;

        match key.as_str() {
            "general.architecture" => {
                if value_type == GGUF_TYPE_STRING {
                    result.architecture = Some(read_gguf_string(&mut reader)?);
                } else {
                    skip_value(&mut reader, value_type)?;
                }
            }
            "general.name" => {
                if value_type == GGUF_TYPE_STRING {
                    result.name = Some(read_gguf_string(&mut reader)?);
                } else {
                    skip_value(&mut reader, value_type)?;
                }
            }
            "general.quantization_version" => {
                if value_type == GGUF_TYPE_STRING {
                    result.quantization_version = Some(read_gguf_string(&mut reader)?);
                } else if value_type == GGUF_TYPE_UINT32 {
                    let val = read_u32_le(&mut reader)?;
                    result.quantization_version = Some(format!("{}", val));
                } else {
                    skip_value(&mut reader, value_type)?;
                }
            }
            _ => {
                skip_value(&mut reader, value_type)?;
            }
        }
    }

    Ok(result)
}

// ─── 辅助函数 ───────────────────────────────────────────────

/// 将字节数格式化为人类可读的字符串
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

/// 从文件名推断量化类型
fn infer_quantization(filename: &str) -> Option<String> {
    let upper = filename.to_uppercase();
    let patterns = [
        "IQ2_XXS",
        "IQ2_XS",
        "IQ2_S",
        "IQ2_M",
        "IQ3_XXS",
        "IQ3_XS",
        "IQ3_S",
        "IQ3_M",
        "IQ4_NL",
        "IQ4_XS",
        "Q2_K_S",
        "Q2_K",
        "Q3_K_S",
        "Q3_K_M",
        "Q3_K_L",
        "Q4_0",
        "Q4_1",
        "Q4_K_S",
        "Q4_K_M",
        "Q4_K_L",
        "Q5_0",
        "Q5_1",
        "Q5_K_S",
        "Q5_K_M",
        "Q5_K_L",
        "Q6_K",
        "Q8_0",
        "F16",
        "BF16",
        "F32",
    ];
    for p in &patterns {
        if upper.contains(p) {
            return Some(p.to_string());
        }
    }
    None
}

/// 从文件名推断参数规模（如 "7B", "1.5B", "70B"）
fn infer_parameters(filename: &str) -> Option<String> {
    let lower = filename.to_lowercase();
    // 按非字母数字字符拆分，检查以 'b' 结尾的部分
    for part in lower.split(|c: char| !c.is_alphanumeric()) {
        if part.ends_with('b') && part.len() > 1 {
            let num_part = &part[..part.len() - 1];
            if num_part
                .chars()
                .all(|c| c.is_ascii_digit() || c == '.')
                && num_part.chars().any(|c| c.is_ascii_digit())
            {
                return Some(part.to_uppercase());
            }
        }
    }
    None
}

/// 格式化文件修改时间
fn format_modified_time(metadata: &fs::Metadata) -> String {
    metadata
        .modified()
        .map(|t: SystemTime| {
            let datetime: DateTime<Local> = t.into();
            datetime.format("%Y-%m-%d %H:%M:%S").to_string()
        })
        .unwrap_or_else(|_| "Unknown".to_string())
}

/// 递归扫描目录中的 .gguf 文件
fn scan_gguf_files(dir: &Path, results: &mut Vec<std::path::PathBuf>) -> Result<(), String> {
    if !dir.is_dir() {
        return Err(format!("路径不是目录: {}", dir.display()));
    }
    let entries = fs::read_dir(dir).map_err(|e| format!("读取目录失败: {}", e))?;
    for entry in entries {
        let entry = entry.map_err(|e| format!("读取目录条目失败: {}", e))?;
        let path = entry.path();
        if path.is_dir() {
            scan_gguf_files(&path, results)?;
        } else {
            let is_gguf = path
                .extension()
                .and_then(|e| e.to_str())
                .map(|e| e.eq_ignore_ascii_case("gguf"))
                .unwrap_or(false);
            if is_gguf {
                results.push(path);
            }
        }
    }
    Ok(())
}

/// 检测同目录下是否有配套的 mmproj 视觉模型文件（内部版本，返回 bool）
fn has_mmproj_internal(model_path: &Path) -> bool {
    detect_mmproj_path_internal(model_path).is_some()
}

/// 检测同目录下是否有配套的 mmproj 视觉模型文件（内部版本，返回路径）
fn detect_mmproj_path_internal(model_path: &Path) -> Option<String> {
    let dir = model_path.parent()?;
    let entries = fs::read_dir(dir).ok()?;

    for entry in entries {
        let entry = entry.ok()?;
        let entry_path = entry.path();

        let is_gguf = entry_path
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.eq_ignore_ascii_case("gguf"))
            .unwrap_or(false);

        if !is_gguf {
            continue;
        }

        let name = entry_path.file_name().and_then(|s| s.to_str())?;
        if name.to_lowercase().contains("mmproj") {
            return Some(entry_path.to_string_lossy().to_string());
        }
    }

    None
}

/// 为单个 .gguf 文件构建 ModelInfo
fn build_model_info(file_path: &Path) -> Result<ModelInfo, String> {
    let path_str = file_path.to_string_lossy().to_string();
    let filename = file_path
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_string();

    let metadata = fs::metadata(file_path).map_err(|e| format!("读取文件元数据失败: {}", e))?;
    let size_bytes = metadata.len();
    let size_display = format_size(size_bytes);
    let modified_time = format_modified_time(&metadata);

    let quantization = infer_quantization(&filename);
    let parameters = infer_parameters(&filename);
    let has_mmproj = has_mmproj_internal(file_path);

    // 尝试从 GGUF 头部解析架构信息
    let architecture = parse_gguf_metadata(file_path)
        .ok()
        .and_then(|m| m.architecture);

    Ok(ModelInfo {
        path: path_str,
        filename,
        size_bytes,
        size_display,
        quantization,
        parameters,
        architecture,
        has_mmproj,
        modified_time,
    })
}

// ─── Tauri 命令 ─────────────────────────────────────────────

/// 扫描目录下所有 .gguf 文件
#[tauri::command]
pub fn scan_models(dir: String) -> Result<Vec<ModelInfo>, String> {
    let dir_path = Path::new(&dir);
    if !dir_path.exists() {
        return Err(format!("目录不存在: {}", dir));
    }
    if !dir_path.is_dir() {
        return Err(format!("路径不是目录: {}", dir));
    }

    let mut gguf_files = Vec::new();
    scan_gguf_files(dir_path, &mut gguf_files)?;

    let mut models = Vec::new();
    for file_path in gguf_files {
        match build_model_info(&file_path) {
            Ok(info) => models.push(info),
            Err(e) => {
                // 单个文件解析失败不影响整体扫描
                eprintln!("解析模型信息失败 {:?}: {}", file_path, e);
            }
        }
    }

    // 按文件名排序
    models.sort_by(|a, b| a.filename.to_lowercase().cmp(&b.filename.to_lowercase()));

    Ok(models)
}

/// 获取单个模型详细信息
#[tauri::command]
pub fn get_model_info(path: String) -> Result<ModelInfo, String> {
    let file_path = Path::new(&path);
    if !file_path.exists() {
        return Err(format!("文件不存在: {}", path));
    }
    build_model_info(file_path)
}

/// 检测配套视觉模型文件
#[tauri::command]
pub fn detect_mmproj(model_path: String) -> Result<Option<String>, String> {
    let file_path = Path::new(&model_path);
    if !file_path.exists() {
        return Err(format!("模型文件不存在: {}", model_path));
    }
    Ok(detect_mmproj_path_internal(file_path))
}
