# HTTP REST API

<cite>
**本文引用的文件**
- [src-tauri/src/lib.rs](file://src-tauri/src/lib.rs)
- [src-tauri/src/main.rs](file://src-tauri/src/main.rs)
- [src-tauri/Cargo.toml](file://src-tauri/Cargo.toml)
- [src-tauri/tauri.conf.json](file://src-tauri/tauri.conf.json)
- [src-tauri/src/commands/mod.rs](file://src-tauri/src/commands/mod.rs)
- [src-tauri/src/commands/config.rs](file://src-tauri/src/commands/config.rs)
- [src-tauri/src/commands/server.rs](file://src-tauri/src/commands/server.rs)
- [src-tauri/src/commands/models.rs](file://src-tauri/src/commands/models.rs)
- [src-tauri/src/commands/gpu.rs](file://src-tauri/src/commands/gpu.rs)
- [src-tauri/src/commands/download.rs](file://src-tauri/src/commands/download.rs)
- [src-tauri/src/commands/search.rs](file://src-tauri/src/commands/search.rs)
- [src-tauri/src/commands/voice.rs](file://src-tauri/src/commands/voice.rs)
- [src/services/chat.ts](file://src/services/chat.ts)
- [src/services/models.ts](file://src/services/models.ts)
- [src/services/download.ts](file://src/services/download.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考虑](#性能考虑)
8. [故障排除指南](#故障排除指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件为 LlampDesk 桌面应用的 HTTP REST API 完整文档。该应用采用 Tauri + Rust 后端与 React 前端结合的方式，提供本地大模型推理服务的桌面客户端。后端通过 Tauri 插件暴露命令接口，并由前端通过 Tauri IPC 调用；同时，应用内置 llama.cpp 服务器作为推理后端，前端通过 HTTP 访问该本地服务器。

- 本地推理服务器默认监听地址与端口可在 CLI 参数中配置，默认为 127.0.0.1:8080。
- 前端通过 HTTP 访问本地推理服务器的 OpenAI 兼容接口，如 /v1/chat/completions。
- 后端还提供多种管理类命令，用于模型管理、下载、GPU 监控、语音功能等，这些命令通过 Tauri IPC 调用，而非直接暴露为 HTTP REST API。

本文件将重点记录：
- 前端访问的本地推理服务器 HTTP 接口（OpenAI 兼容）。
- 后端通过 Tauri 暴露的命令接口（IPC），并说明其与 HTTP 的关系。
- 认证方式、请求头、数据验证规则、状态码与错误处理。
- API 版本管理与向后兼容性策略。

## 项目结构
应用采用“前端 + Tauri 后端 + 本地推理服务器”的三层架构：
- 前端：React/Vite，负责用户界面与交互，调用本地推理服务器的 HTTP 接口。
- Tauri 后端：Rust，通过插件暴露命令接口，管理本地推理服务器生命周期、模型、下载、GPU、语音等功能。
- 本地推理服务器：llama.cpp 提供的 HTTP 服务器，前端通过 HTTP 访问。

```mermaid
graph TB
subgraph "前端"
FE["React 应用<br/>src/*"]
ChatTS["聊天服务<br/>src/services/chat.ts"]
ModelsTS["模型服务<br/>src/services/models.ts"]
DownloadTS["下载服务<br/>src/services/download.ts"]
end
subgraph "Tauri 后端"
LibRS["应用入口<br/>src-tauri/src/lib.rs"]
Cmds["命令模块<br/>src-tauri/src/commands/*"]
MainRS["CLI/启动<br/>src-tauri/src/main.rs"]
end
subgraph "本地推理服务器"
Llama["llama.cpp 服务器<br/>HTTP 127.0.0.1:8080"]
end
FE --> ChatTS
FE --> ModelsTS
FE --> DownloadTS
ChatTS --> Llama
ModelsTS --> Cmds
DownloadTS --> Cmds
LibRS --> Cmds
MainRS --> Llama
```

图表来源
- [src-tauri/src/lib.rs:10-76](file://src-tauri/src/lib.rs#L10-L76)
- [src-tauri/src/main.rs:40-124](file://src-tauri/src/main.rs#L40-L124)
- [src/services/chat.ts:28](file://src/services/chat.ts#L28)

章节来源
- [src-tauri/src/lib.rs:10-76](file://src-tauri/src/lib.rs#L10-L76)
- [src-tauri/src/main.rs:40-124](file://src-tauri/src/main.rs#L40-L124)

## 核心组件
- 本地推理服务器（llama.cpp）
  - 前端通过 HTTP 访问，端口默认 8080，主机默认 127.0.0.1。
  - 支持 OpenAI 兼容的 /v1/chat/completions 接口，支持流式响应。
- Tauri 命令接口（IPC）
  - 通过 tauri::invoke 调用，用于模型扫描、下载、GPU 监控、语音功能等。
  - 不直接暴露为 HTTP REST API，但与前端交互通过 IPC。
- 前端服务层
  - 封装对本地服务器的 HTTP 请求与对后端命令的 IPC 调用。

章节来源
- [src/services/chat.ts:28](file://src/services/chat.ts#L28)
- [src-tauri/src/lib.rs:29-73](file://src-tauri/src/lib.rs#L29-L73)

## 架构总览
下图展示前端如何通过 HTTP 访问本地推理服务器，以及后端命令如何支撑模型与下载管理。

```mermaid
sequenceDiagram
participant UI as "前端界面"
participant Chat as "聊天服务(chat.ts)"
participant IPC as "Tauri IPC"
participant Server as "本地推理服务器(llama.cpp)"
participant Backend as "后端命令(commands/*)"
UI->>Chat : 发送消息
Chat->>Server : POST /v1/chat/completions (流式)
Server-->>Chat : SSE 数据块
Chat-->>UI : 分片文本/思考块
UI->>IPC : 调用模型/下载相关命令
IPC->>Backend : 执行命令(scan_models/.../start_download/...)
Backend-->>IPC : 返回结果或事件
IPC-->>UI : 命令结果
```

图表来源
- [src/services/chat.ts:28](file://src/services/chat.ts#L28)
- [src-tauri/src/lib.rs:29-73](file://src-tauri/src/lib.rs#L29-L73)

## 详细组件分析

### 聊天服务（本地推理服务器）
- 接口：/v1/chat/completions
- 方法：POST
- 请求头：
  - Content-Type: application/json
- 请求体字段：
  - model: 字符串，模型标识（可选）
  - messages: 数组，每项包含 role 与 content
  - stream: 布尔，是否启用流式响应
  - temperature: 浮点数，采样温度
  - top_p: 浮点数，核采样概率
  - top_k: 整数，候选集大小
  - max_tokens: 整数，最大生成长度
- 响应：
  - 流式响应（SSE），逐块返回 choices[0].delta.content
  - 支持<think>与</think>包裹的思考内容分发
- 状态码：
  - 200 OK：成功
  - 非 200：错误，前端读取错误文本
- 错误处理：
  - 前端捕获网络错误与流读取异常，支持取消信号
- 认证：
  - 未设置认证（本地 127.0.0.1:8080）

```mermaid
sequenceDiagram
participant FE as "前端"
participant Chat as "chat.ts"
participant LLM as "本地推理服务器"
FE->>Chat : 调用 sendMessage
Chat->>LLM : POST /v1/chat/completions
LLM-->>Chat : data : {choices : [{delta : {content : ...}}]}
Chat-->>FE : onChunk(content)
LLM-->>Chat : data : [DONE]
Chat-->>FE : onDone()
```

图表来源
- [src/services/chat.ts:18-177](file://src/services/chat.ts#L18-L177)

章节来源
- [src/services/chat.ts:18-177](file://src/services/chat.ts#L18-L177)

### 模型管理（Tauri 命令）
- 端点（IPC）：scan_models
  - 方法：invoke
  - 参数：dir（目录路径）
  - 响应：ModelInfo 数组
- 端点（IPC）：get_model_info
  - 方法：invoke
  - 参数：path（模型文件路径）
  - 响应：ModelInfo
- 端点（IPC）：detect_mmproj
  - 方法：invoke
  - 参数：model_path
  - 响应：可选字符串（配套 mmproj 文件路径）

```mermaid
sequenceDiagram
participant FE as "前端"
participant IPC as "Tauri IPC"
participant Models as "models.rs"
FE->>IPC : invoke scan_models({dir})
IPC->>Models : scan_models(dir)
Models-->>IPC : Vec<ModelInfo>
IPC-->>FE : ModelInfo[]
```

图表来源
- [src/services/models.ts:4-26](file://src/services/models.ts#L4-L26)
- [src-tauri/src/commands/models.rs:419-468](file://src-tauri/src/commands/models.rs#L419-L468)

章节来源
- [src/services/models.ts:4-26](file://src/services/models.ts#L4-L26)
- [src-tauri/src/commands/models.rs:419-468](file://src-tauri/src/commands/models.rs#L419-L468)

### 下载服务（Tauri 命令）
- 端点（IPC）：search_hf_models
  - 方法：invoke
  - 参数：query、limit
  - 响应：HfModelResult 数组
- 端点（IPC）：get_hf_model_files
  - 方法：invoke
  - 参数：model_id
  - 响应：HfFileInfo 数组
- 端点（IPC）：start_download
  - 方法：invoke
  - 参数：url、target_dir、filename
  - 响应：任务 ID（字符串）
- 端点（IPC）：pause_download/resume_download/cancel_download
  - 方法：invoke
  - 参数：task_id
- 端点（IPC）：get_download_tasks
  - 方法：invoke
  - 响应：DownloadTask 数组

```mermaid
sequenceDiagram
participant FE as "前端"
participant IPC as "Tauri IPC"
participant DL as "download.rs"
FE->>IPC : invoke start_download({url,target_dir,filename})
IPC->>DL : start_download(...)
DL-->>IPC : task_id
IPC-->>FE : task_id
DL-->>FE : 下载进度事件(download-progress)
```

图表来源
- [src/services/download.ts:4-30](file://src/services/download.ts#L4-L30)
- [src-tauri/src/commands/download.rs:247-320](file://src-tauri/src/commands/download.rs#L247-L320)

章节来源
- [src/services/download.ts:4-30](file://src/services/download.ts#L4-L30)
- [src-tauri/src/commands/download.rs:120-243](file://src-tauri/src/commands/download.rs#L120-L243)
- [src-tauri/src/commands/download.rs:247-634](file://src-tauri/src/commands/download.rs#L247-L634)

### 服务器控制（Tauri 命令）
- 端点（IPC）：start_server
  - 方法：invoke
  - 参数：ServerConfig
  - 响应：ServerStatus
- 端点（IPC）：stop_server
  - 方法：invoke
  - 响应：空
- 端点（IPC）：restart_server
  - 方法：invoke
  - 参数：ServerConfig
  - 响应：ServerStatus
- 端点（IPC）：get_server_status
  - 方法：invoke
  - 响应：ServerStatus
- 端点（IPC）：get_available_backends
  - 方法：invoke
  - 响应：BackendInfo 数组
- 端点（IPC）：get_server_logs
  - 方法：invoke
  - 参数：n（可选）
  - 响应：日志行数组
- 端点（IPC）：set_watchdog/get_watchdog_status
  - 方法：invoke
  - 参数：enabled
  - 响应：布尔值

章节来源
- [src-tauri/src/commands/server.rs:12-150](file://src-tauri/src/commands/server.rs#L12-L150)

### GPU 监控（Tauri 命令）
- 端点（IPC）：get_gpu_info
  - 方法：invoke
  - 响应：GpuMonitorData
- 端点（IPC）：start_gpu_monitor
  - 方法：invoke
  - 响应：空（周期性触发 gpu-update 事件）
- 端点（IPC）：stop_gpu_monitor
  - 方法：invoke
  - 响应：空

章节来源
- [src-tauri/src/commands/gpu.rs:155-217](file://src-tauri/src/commands/gpu.rs#L155-L217)

### 语音功能（Tauri 命令）
- 端点（IPC）：get_voice_status
  - 方法：invoke
  - 响应：VoiceStatus
- 端点（IPC）：start_recording
  - 方法：invoke
  - 响应：空
- 端点（IPC）：stop_recording
  - 方法：invoke
  - 参数：audio_base64、whisper_model、language
  - 响应：转写文本
- 端点（IPC）：speak_text
  - 方法：invoke
  - 参数：text、VoiceConfig
  - 响应：空
- 端点（IPC）：stop_speaking
  - 方法：invoke
  - 响应：空
- 端点（IPC）：check_voice_dependencies
  - 方法：invoke
  - 响应：VoiceDepsStatus

章节来源
- [src-tauri/src/commands/voice.rs:137-366](file://src-tauri/src/commands/voice.rs#L137-L366)

### 搜索功能（Tauri 命令）
- 端点（IPC）：web_search
  - 方法：invoke
  - 参数：query、max_results
  - 响应：SearchResult 数组
- 端点（IPC）：format_search_context
  - 方法：invoke
  - 参数：results
  - 响应：格式化后的字符串

章节来源
- [src-tauri/src/commands/search.rs:15-136](file://src-tauri/src/commands/search.rs#L15-L136)

### 配置管理（Tauri 命令）
- 端点（IPC）：get_settings/save_settings
  - 方法：invoke
  - 参数：AppSettings
  - 响应：空或 AppSettings
- 端点（IPC）：get_model_profile/save_model_profile/get_all_profiles
  - 方法：invoke
  - 参数：ModelProfile 或 model_path
  - 响应：ModelProfile 或数组

章节来源
- [src-tauri/src/commands/config.rs:117-169](file://src-tauri/src/commands/config.rs#L117-L169)

## 依赖关系分析
- 插件与能力
  - tauri-plugin-http：提供 HTTP 客户端能力（用于下载与外部 API 调用）。
  - tauri-plugin-shell/fs/process：提供系统命令、文件系统与进程管理能力。
- 启动流程
  - CLI 解析参数（host/port 等），在无 GUI 模式下启动本地推理服务器。
  - GUI 模式下，通过 Tauri Builder 注册命令与插件，启动后台看门狗任务。

```mermaid
graph LR
Cargo["Cargo.toml 依赖"] --> HTTP["tauri-plugin-http"]
Cargo --> Shell["tauri-plugin-shell"]
Cargo --> FS["tauri-plugin-fs"]
Cargo --> Proc["tauri-plugin-process"]
Lib["lib.rs 注册"] --> HTTP
Lib --> Shell
Lib --> FS
Lib --> Proc
```

图表来源
- [src-tauri/Cargo.toml:15-31](file://src-tauri/Cargo.toml#L15-L31)
- [src-tauri/src/lib.rs:13-28](file://src-tauri/src/lib.rs#L13-L28)

章节来源
- [src-tauri/Cargo.toml:15-31](file://src-tauri/Cargo.toml#L15-L31)
- [src-tauri/src/lib.rs:13-28](file://src-tauri/src/lib.rs#L13-L28)

## 性能考虑
- 流式响应
  - 聊天接口采用流式响应，前端按块接收增量文本，降低首字延迟。
- 下载并发与断点续传
  - 下载任务支持断点续传（Range 请求），并异步更新进度与速度。
- GPU 监控
  - 定期轮询 GPU 信息，周期性推送事件，避免阻塞主线程。
- 本地访问
  - 本地 127.0.0.1:8080 访问，避免网络开销；注意防火墙与端口占用。

## 故障排除指南
- 本地推理服务器未启动
  - 确认 CLI 参数（--host/--port/--model 等）正确，查看启动日志。
  - 前端请求返回非 200 时，读取错误文本进行定位。
- 下载失败
  - 检查网络连通性与目标 URL；查看任务状态与错误信息。
  - 断点续传失败时，可取消后重新开始。
- 语音功能异常
  - 检查 Python、faster-whisper、edge-tts、ffmpeg 是否安装。
  - 确认脚本路径与权限。
- GPU 监控
  - nvidia-smi/vulkaninfo 未安装或不可用时，监控不可用。

章节来源
- [src/services/chat.ts:58-62](file://src/services/chat.ts#L58-L62)
- [src-tauri/src/commands/voice.rs:330-366](file://src-tauri/src/commands/voice.rs#L330-L366)
- [src-tauri/src/commands/download.rs:343-353](file://src-tauri/src/commands/download.rs#L343-L353)

## 结论
本项目通过 Tauri 将本地推理服务器与桌面应用能力整合，前端通过 HTTP 访问本地推理接口，后端通过 IPC 提供模型、下载、GPU、语音等管理能力。API 设计遵循 OpenAI 兼容风格，便于迁移与扩展。建议在生产环境中增加鉴权与速率限制，并完善错误日志与健康检查。

## 附录

### API 版本管理与兼容性
- 当前版本
  - 产品版本：0.1.0
  - 项目版本：0.1.0
- 兼容性策略
  - 本地推理服务器接口遵循 OpenAI 兼容风格，尽量保持向后兼容。
  - 后端命令接口（IPC）在 0.1.0 版本内保持稳定，新增字段以可选方式提供。

章节来源
- [src-tauri/tauri.conf.json:1-40](file://src-tauri/tauri.conf.json#L1-L40)
- [src-tauri/src/main.rs:7-13](file://src-tauri/src/main.rs#L7-L13)