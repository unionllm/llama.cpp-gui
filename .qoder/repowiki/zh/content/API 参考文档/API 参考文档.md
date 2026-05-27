# API 参考文档

<cite>
**本文档引用的文件**
- [src-tauri/src/main.rs](file://src-tauri/src/main.rs)
- [src-tauri/src/lib.rs](file://src-tauri/src/lib.rs)
- [src-tauri/Cargo.toml](file://src-tauri/Cargo.toml)
- [src-tauri/tauri.conf.json](file://src-tauri/tauri.conf.json)
- [package.json](file://package.json)
- [src-tauri/src/commands/mod.rs](file://src-tauri/src/commands/mod.rs)
- [src-tauri/src/commands/config.rs](file://src-tauri/src/commands/config.rs)
- [src-tauri/src/commands/server.rs](file://src-tauri/src/commands/server.rs)
- [src-tauri/src/commands/models.rs](file://src-tauri/src/commands/models.rs)
- [src-tauri/src/commands/gpu.rs](file://src-tauri/src/commands/gpu.rs)
- [src-tauri/src/commands/download.rs](file://src-tauri/src/commands/download.rs)
- [src-tauri/src/commands/search.rs](file://src-tauri/src/commands/search.rs)
- [src-tauri/src/commands/voice.rs](file://src-tauri/src/commands/voice.rs)
- [src/services/chat.ts](file://src/services/chat.ts)
- [src/services/server.ts](file://src/services/server.ts)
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
本文件为 LlampDesk 的完整 API 参考文档，涵盖两类接口：
- Tauri 原生命令接口：通过 @tauri-apps/api 在前端调用 Rust 后端能力，用于配置管理、模型与后端管理、GPU 监控、下载队列、语音识别与合成、Web 搜索等。
- HTTP API 接口：基于内置 llama.cpp 服务器提供的 OpenAI 兼容接口，支持聊天补全的 Server-Sent Events 流式输出。

文档同时说明认证机制、限流策略、版本管理、最佳实践与性能优化建议，并提供请求/响应示例与错误处理示例。

## 项目结构
LlampDesk 采用 Tauri v2 桌面应用架构，前端使用 React/Vite，后端 Rust 提供原生命令与 HTTP 服务：
- 前端服务层：React 组件与服务封装，负责调用 Tauri 命令与 HTTP API。
- Tauri 命令层：Rust 模块化命令，统一注册到 Tauri Builder。
- HTTP 服务层：内置 llama.cpp 服务器，提供 OpenAI 兼容的 /v1/chat/completions 接口。

```mermaid
graph TB
subgraph "前端"
FE["React 应用<br/>Vite 构建"]
SVC_CHAT["聊天服务<br/>src/services/chat.ts"]
SVC_SERVER["服务封装<br/>src/services/server.ts"]
end
subgraph "Tauri 容器"
TAURI["Tauri 应用<br/>src-tauri/src/lib.rs"]
CMDS["命令模块<br/>src-tauri/src/commands/*"]
end
subgraph "后端服务"
LLAMA["llama.cpp 服务器<br/>HTTP 8080"]
end
FE --> SVC_CHAT
FE --> SVC_SERVER
SVC_CHAT --> LLAMA
SVC_SERVER --> TAURI
TAURI --> CMDS
```

图表来源
- [src-tauri/src/lib.rs:10-76](file://src-tauri/src/lib.rs#L10-L76)
- [src/services/chat.ts:18-177](file://src/services/chat.ts#L18-L177)
- [src/services/server.ts:16-64](file://src/services/server.ts#L16-L64)

章节来源
- [src-tauri/src/lib.rs:10-76](file://src-tauri/src/lib.rs#L10-L76)
- [src-tauri/tauri.conf.json:6-11](file://src-tauri/tauri.conf.json#L6-L11)
- [package.json:6-11](file://package.json#L6-L11)

## 核心组件
- Tauri 命令注册：在应用启动时集中注册所有命令，统一暴露给前端调用。
- 命令模块划分：config、server、models、gpu、download、search、voice 等。
- HTTP 服务：内置 llama.cpp 服务器，前端通过 localhost:8080 提供 OpenAI 兼容接口。

章节来源
- [src-tauri/src/lib.rs:29-73](file://src-tauri/src/lib.rs#L29-L73)
- [src-tauri/src/commands/mod.rs:1-8](file://src-tauri/src/commands/mod.rs#L1-L8)

## 架构总览
下图展示前端调用链路与后端能力：

```mermaid
sequenceDiagram
participant UI as "前端组件"
participant SVC as "服务封装<br/>server.ts"
participant TAU as "Tauri 命令"
participant CMD as "命令实现<br/>commands/*"
participant HTTP as "llama.cpp 服务器"
UI->>SVC : 调用 startServer()/stopServer()
SVC->>TAU : invoke('start_server'|'stop_server')
TAU->>CMD : 调用对应命令
CMD-->>TAU : 返回 ServerStatus
TAU-->>SVC : 返回 ServerStatus
SVC-->>UI : 返回 ServerStatus
UI->>HTTP : POST /v1/chat/completions (SSE)
HTTP-->>UI : data : {...} / data : [DONE]
```

图表来源
- [src/services/server.ts:16-35](file://src/services/server.ts#L16-L35)
- [src/services/chat.ts:28-62](file://src/services/chat.ts#L28-L62)
- [src-tauri/src/commands/server.rs:12-58](file://src-tauri/src/commands/server.rs#L12-L58)

## 详细组件分析

### Tauri 原生命令 API

#### 配置管理
- get_settings
  - 描述：读取应用设置
  - 返回：AppSettings
- save_settings
  - 描述：保存应用设置
  - 参数：AppSettings
- get_model_profile
  - 描述：按模型路径查询配置档案
  - 参数：model_path: String
  - 返回：Option<ModelProfile>
- save_model_profile
  - 描述：保存模型配置档案
  - 参数：ModelProfile
- get_all_profiles
  - 描述：获取所有模型配置档案
  - 返回：Vec<ModelProfile>

章节来源
- [src-tauri/src/commands/config.rs:117-169](file://src-tauri/src/commands/config.rs#L117-L169)

#### 服务器控制
- start_server
  - 描述：启动 llama.cpp 服务器
  - 参数：ServerConfig
  - 返回：ServerStatus
- stop_server
  - 描述：停止服务器（禁用看门狗自动重启）
  - 返回：()
- restart_server
  - 描述：重启服务器（先停止再启动）
  - 参数：ServerConfig
  - 返回：ServerStatus
- get_server_status
  - 描述：查询服务器状态
  - 返回：ServerStatus
- get_available_backends
  - 描述：扫描可用后端（llama.cpp 及 CUDA/Vulkan/ROCm 变体）
  - 返回：Vec<BackendInfo>
- check_backend_version_cmd
  - 描述：检查后端版本
  - 参数：path: String
  - 返回：Option<String>
- get_server_logs
  - 描述：获取服务器日志片段
  - 参数：n: Option<usize>
  - 返回：Vec<String>
- set_watchdog
  - 描述：开启/关闭看门狗
  - 参数：enabled: bool
  - 返回：bool
- get_watchdog_status
  - 描述：查询看门狗状态
  - 返回：bool
- download_backend
  - 描述：占位接口（预留下载后端）

章节来源
- [src-tauri/src/commands/server.rs:12-150](file://src-tauri/src/commands/server.rs#L12-L150)

#### 模型管理
- scan_models
  - 描述：扫描目录下的 .gguf 模型
  - 参数：dir: String
  - 返回：Vec<ModelInfo>
- get_model_info
  - 描述：获取单个模型详细信息
  - 参数：path: String
  - 返回：ModelInfo
- detect_mmproj
  - 描述：检测配套视觉模型文件（mmproj）
  - 参数：model_path: String
  - 返回：Option<String>

章节来源
- [src-tauri/src/commands/models.rs:419-468](file://src-tauri/src/commands/models.rs#L419-L468)

#### GPU 监控
- get_gpu_info
  - 描述：一次性获取 GPU 信息
  - 返回：GpuMonitorData
- start_gpu_monitor
  - 描述：启动 GPU 监控（周期性采集并事件推送）
  - 返回：()
- stop_gpu_monitor
  - 描述：停止 GPU 监控
  - 返回：()

章节来源
- [src-tauri/src/commands/gpu.rs:155-217](file://src-tauri/src/commands/gpu.rs#L155-L217)

#### 下载队列
- search_hf_models
  - 描述：搜索 Hugging Face 上的 GGUF 模型
  - 参数：query: String, limit: u32
  - 返回：Vec<HfModelResult>
- get_hf_model_files
  - 描述：获取模型文件清单
  - 参数：model_id: String
  - 返回：Vec<HfFileInfo>
- start_download
  - 描述：开始下载任务
  - 参数：url: String, target_dir: String, filename: String
  - 返回：String (任务 ID)
- pause_download
  - 描述：暂停下载
  - 参数：task_id: String
  - 返回：()
- resume_download
  - 描述：恢复下载
  - 参数：task_id: String
  - 返回：()
- cancel_download
  - 描述：取消下载并清理资源
  - 参数：task_id: String
  - 返回：()
- get_download_tasks
  - 描述：获取当前下载任务列表
  - 返回：Vec<DownloadTask>

章节来源
- [src-tauri/src/commands/download.rs:120-634](file://src-tauri/src/commands/download.rs#L120-L634)

#### 搜索
- web_search
  - 描述：使用 DuckDuckGo HTML 源进行网页搜索
  - 参数：query: String, max_results: u32
  - 返回：Vec<SearchResult>
- format_search_context
  - 描述：格式化搜索结果为上下文文本
  - 参数：results: Vec<SearchResult>
  - 返回：String

章节来源
- [src-tauri/src/commands/search.rs:15-136](file://src-tauri/src/commands/search.rs#L15-L136)

#### 语音
- get_voice_status
  - 描述：查询语音功能就绪状态
  - 返回：VoiceStatus
- start_recording
  - 描述：标记录音开始（实际录音由前端 WebAudio 负责）
  - 返回：()
- stop_recording
  - 描述：结束录音并调用 Whisper 脚本转写
  - 参数：audio_base64: Option<String>, whisper_model: Option<String>, language: Option<String>
  - 返回：String (转写文本)
- speak_text
  - 描述：TTS 文本转语音并播放
  - 参数：text: String, config: VoiceConfig
  - 返回：()
- stop_speaking
  - 描述：停止播放
  - 返回：()
- check_voice_dependencies
  - 描述：检测语音相关依赖（Python、faster-whisper、edge-tts、ffmpeg）
  - 返回：VoiceDepsStatus

章节来源
- [src-tauri/src/commands/voice.rs:137-366](file://src-tauri/src/commands/voice.rs#L137-L366)

### HTTP API 接口

#### 聊天补全（OpenAI 兼容）
- 端点：POST /v1/chat/completions
- 认证：无（本地回环）
- 请求头：Content-Type: application/json
- 请求体字段：
  - model: 字符串（模型标识）
  - messages: 数组（对象数组，含 role 与 content）
  - stream: 布尔（是否启用流式输出）
  - temperature: 数值（采样温度）
  - top_p: 数值（核采样概率）
  - top_k: 整数（候选集大小）
  - max_tokens: 整数（最大生成长度）
- 响应：Server-Sent Events 流
  - 每行以 data: 开头，JSON 字符串
  - 最后一行 data: [DONE]
- 状态码：200 成功；非 2xx 时前端解析错误文本
- 示例请求（节选字段）：
  - POST /v1/chat/completions
  - Content-Type: application/json
  - {"model":"default","messages":[{"role":"user","content":"你好"}],"stream":true,"temperature":0.7,"top_p":0.9,"top_k":40,"max_tokens":512}
- 示例响应（节选）：
  - data: {"id":"...","object":"chat.completion.chunk","choices":[{"delta":{"content":"你好"}}]}
  - data: {"id":"...","object":"chat.completion.chunk","choices":[{"delta":{"content":"世界"}}]}
  - data: [DONE]

章节来源
- [src/services/chat.ts:28-62](file://src/services/chat.ts#L28-L62)
- [src/services/chat.ts:99-161](file://src/services/chat.ts#L99-L161)

### Server-Sent Events (SSE) 实时通信
- 事件源：/v1/chat/completions（stream=true）
- 事件格式：每行为 data: JSON
- 结束标记：data: [DONE]
- 前端解析要点：
  - 按行分割缓冲区
  - 过滤注释行（以 : 开头）
  - 解析 choices[0].delta.content 获取增量文本
  - 支持<think>...</think>思维块分离与回调

章节来源
- [src/services/chat.ts:75-161](file://src/services/chat.ts#L75-L161)

## 依赖关系分析

```mermaid
graph LR
MAIN["src-tauri/src/main.rs"]
LIB["src-tauri/src/lib.rs"]
CFG["commands/config.rs"]
SRV["commands/server.rs"]
MOD["commands/models.rs"]
GPU["commands/gpu.rs"]
DLD["commands/download.rs"]
SEA["commands/search.rs"]
VOI["commands/voice.rs"]
MAIN --> LIB
LIB --> CFG
LIB --> SRV
LIB --> MOD
LIB --> GPU
LIB --> DLD
LIB --> SEA
LIB --> VOI
```

图表来源
- [src-tauri/src/main.rs:41-52](file://src-tauri/src/main.rs#L41-L52)
- [src-tauri/src/lib.rs:29-73](file://src-tauri/src/lib.rs#L29-L73)

章节来源
- [src-tauri/src/commands/mod.rs:1-8](file://src-tauri/src/commands/mod.rs#L1-L8)

## 性能考虑
- SSE 流式传输：前端逐行解析，避免一次性加载大量数据；建议及时消费增量内容，减少 UI 抖动。
- GPU 监控：默认 2 秒轮询一次，停止监控时立即释放资源；避免长时间高频轮询。
- 下载任务：断点续传（Range 请求），支持暂停/恢复；建议合理设置并发与缓存策略。
- 语音处理：Whisper/TTS 通过外部脚本执行，注意 I/O 与进程开销；建议在空闲时段或后台执行。
- 服务器参数：根据硬件调整线程数、上下文长度与 GPU 分层，平衡吞吐与延迟。

## 故障排除指南
- 服务器启动失败
  - 检查后端可执行文件是否存在与可执行权限
  - 端口占用：确认 8080 未被占用
  - 日志查看：使用 get_server_logs 获取最近日志
- SSE 连接异常
  - 确认 stream=true 且服务器正常运行
  - 检查网络代理与防火墙
- 下载失败
  - 检查 URL 与目标目录权限
  - 查看任务 error 字段与事件通知
- 语音功能不可用
  - 使用 check_voice_dependencies 检测缺失依赖
  - 确认 Python、edge-tts、faster-whisper、ffmpeg 可用

章节来源
- [src-tauri/src/commands/server.rs:123-126](file://src-tauri/src/commands/server.rs#L123-L126)
- [src-tauri/src/commands/download.rs:343-353](file://src-tauri/src/commands/download.rs#L343-L353)
- [src-tauri/src/commands/voice.rs:330-366](file://src-tauri/src/commands/voice.rs#L330-L366)

## 结论
LlampDesk 提供了完善的桌面端本地大模型服务方案：Tauri 原生命令覆盖配置、模型、下载、GPU、语音等能力；HTTP API 提供 OpenAI 兼容的流式聊天接口。通过 SSE 实时渲染与事件驱动的下载/监控机制，满足本地部署与实时交互需求。建议结合硬件特性与业务场景优化参数与并发策略，确保稳定高效的用户体验。

## 附录

### 认证机制
- Tauri 原生命令：无认证（仅本地应用内调用）
- HTTP API：无认证（仅本地回环访问）

章节来源
- [src/services/chat.ts:28](file://src/services/chat.ts#L28)

### 限流策略
- 未内置显式限流；建议前端对高频操作（如 GPU 监控轮询、下载并发）进行节流与去抖。

### 版本管理
- 应用版本：0.1.0
- 产品名称与标识：LlampDesk / com.llampdesk
- 前端构建与开发入口：Vite + React
- Tauri 插件：shell、fs、http、process

章节来源
- [src-tauri/tauri.conf.json:3-4](file://src-tauri/tauri.conf.json#L3-L4)
- [package.json:6-11](file://package.json#L6-L11)
- [src-tauri/Cargo.toml:15-31](file://src-tauri/Cargo.toml#L15-L31)