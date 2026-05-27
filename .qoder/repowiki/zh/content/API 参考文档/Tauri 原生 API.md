# Tauri 原生 API

<cite>
**本文引用的文件**
- [src-tauri/src/lib.rs](file://src-tauri/src/lib.rs)
- [src-tauri/src/main.rs](file://src-tauri/src/main.rs)
- [src-tauri/src/commands/mod.rs](file://src-tauri/src/commands/mod.rs)
- [src-tauri/src/commands/config.rs](file://src-tauri/src/commands/config.rs)
- [src-tauri/src/commands/server.rs](file://src-tauri/src/commands/server.rs)
- [src-tauri/src/commands/models.rs](file://src-tauri/src/commands/models.rs)
- [src-tauri/src/commands/gpu.rs](file://src-tauri/src/commands/gpu.rs)
- [src-tauri/src/commands/download.rs](file://src-tauri/src/commands/download.rs)
- [src-tauri/src/commands/search.rs](file://src-tauri/src/commands/search.rs)
- [src-tauri/src/commands/voice.rs](file://src-tauri/src/commands/voice.rs)
- [src-tauri/src/services/server_process.rs](file://src-tauri/src/services/server_process.rs)
- [src-tauri/src/services/watchdog.rs](file://src-tauri/src/services/watchdog.rs)
- [src-tauri/Cargo.toml](file://src-tauri/Cargo.toml)
- [src-tauri/tauri.conf.json](file://src-tauri/tauri.conf.json)
- [src/services/server.ts](file://src/services/server.ts)
- [src/services/models.ts](file://src/services/models.ts)
- [src/services/download.ts](file://src/services/download.ts)
- [src/store/useServerStore.ts](file://src/store/useServerStore.ts)
- [src/store/useModelStore.ts](file://src/store/useModelStore.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件系统性梳理了 Tauri 原生 API 的设计与实现，覆盖服务器控制、模型管理、下载管理、GPU 监控、语音处理、配置管理与搜索功能。文档面向前端与后端开发者，提供命令函数的参数类型、返回值结构、错误处理机制、生命周期与异步处理模式，并说明与前端 Zustand 状态管理的集成方式与数据流传递。

## 项目结构
- 原生层（Rust）位于 src-tauri，包含命令模块、服务模块与入口。
- 前端层（TypeScript）位于 src，包含服务封装与 Zustand 状态管理。
- 命令注册集中在 lib.rs 的 invoke_handler 列表中，统一暴露给前端调用。

```mermaid
graph TB
subgraph "前端"
FE_TS["TypeScript 服务层<br/>src/services/*"]
FE_STORE["Zustand 状态层<br/>src/store/*"]
end
subgraph "Tauri 原生"
LIB["命令注册<br/>src-tauri/src/lib.rs"]
CMDS["命令模块<br/>src-tauri/src/commands/*"]
SRV["服务模块<br/>src-tauri/src/services/*"]
end
FE_TS --> LIB
FE_STORE --> FE_TS
LIB --> CMDS
CMDS --> SRV
```

图表来源
- [src-tauri/src/lib.rs:29-73](file://src-tauri/src/lib.rs#L29-L73)
- [src-tauri/src/commands/mod.rs:1-8](file://src-tauri/src/commands/mod.rs#L1-L8)

章节来源
- [src-tauri/src/lib.rs:10-76](file://src-tauri/src/lib.rs#L10-L76)
- [src-tauri/src/commands/mod.rs:1-8](file://src-tauri/src/commands/mod.rs#L1-L8)

## 核心组件
- 命令模块：按功能划分，包含 config、server、models、gpu、download、search、voice。
- 服务模块：server_process 提供进程管理与日志采集；watchdog 提供崩溃自启。
- 状态管理：lib.rs 在启动时管理 DownloadState、GpuState、ServerState、VoiceRecordingState，供命令使用。
- 前端服务：对 invoke 进行封装，统一参数与返回值转换。

章节来源
- [src-tauri/src/lib.rs:13-28](file://src-tauri/src/lib.rs#L13-L28)
- [src-tauri/src/lib.rs:29-73](file://src-tauri/src/lib.rs#L29-L73)
- [src-tauri/src/services/server_process.rs:113-134](file://src-tauri/src/services/server_process.rs#L113-L134)
- [src-tauri/src/services/watchdog.rs:16-110](file://src-tauri/src/services/watchdog.rs#L16-L110)

## 架构总览
Tauri 通过 invoke_handler 将前端调用映射到 Rust 命令函数，命令函数可直接或间接访问服务模块（如进程管理、监控），并通过 Emitter 发送事件到前端，前端通过 Zustand store 接收并更新 UI。

```mermaid
sequenceDiagram
participant FE as "前端组件"
participant TS as "TypeScript 服务"
participant TAURI as "Tauri invoke_handler"
participant CMD as "Rust 命令"
participant SVC as "服务模块"
participant EVT as "事件系统"
FE->>TS : 调用服务方法
TS->>TAURI : invoke(命令名, 参数)
TAURI->>CMD : 分发到对应命令
CMD->>SVC : 访问状态/执行业务逻辑
SVC-->>EVT : emit(事件, 数据)
EVT-->>FE : 前端监听事件更新 store
CMD-->>TS : 返回结果
TS-->>FE : 返回 Promise 结果
```

图表来源
- [src-tauri/src/lib.rs:29-73](file://src-tauri/src/lib.rs#L29-L73)
- [src-tauri/src/services/server_process.rs:434-574](file://src-tauri/src/services/server_process.rs#L434-L574)
- [src/services/server.ts:16-64](file://src/services/server.ts#L16-L64)

## 详细组件分析

### 配置管理（config）
- 功能：读取/保存应用设置、读取/保存模型配置文件档案。
- 数据结构：
  - AppSettings：主题、语言、端口、模型目录、后端目录、默认上下文大小/线程数、看门狗开关与延迟等。
  - ModelProfile：模型路径、显存层数、上下文大小、线程数、批大小、注意力/内存映射、温度/TopK/惩罚等、分割模式与张量分割、主 GPU、自定义参数。
- 命令：
  - get_settings：返回 AppSettings。
  - save_settings：保存 AppSettings。
  - get_model_profile：按模型路径查询档案。
  - save_model_profile：保存/更新档案。
  - get_all_profiles：返回所有档案。
- 错误处理：文件读写、JSON 解析失败均返回字符串错误。
- 生命周期：首次读取不存在时返回默认值；保存前进行序列化与落盘。

章节来源
- [src-tauri/src/commands/config.rs:8-76](file://src-tauri/src/commands/config.rs#L8-L76)
- [src-tauri/src/commands/config.rs:117-170](file://src-tauri/src/commands/config.rs#L117-L170)

### 服务器控制（server）
- 功能：启动/停止/重启服务器、查询状态、可用后端探测、查看日志、看门狗开关与状态、占位的后端下载。
- 数据结构：
  - ServerConfig：后端路径、模型路径、主机/端口、GPU 层数、上下文大小、线程、批大小、闪存注意力、内存映射、连续批处理、分割模式、张量分割、主 GPU、视觉投影路径、聊天模板、推理开关、自定义参数。
  - ServerStatus：运行状态、PID、端口、模型名、运行时长、后端名。
  - BackendInfo：后端名称、路径、版本、是否存在。
- 命令：
  - start_server：校验后端/模型存在，构建参数并启动子进程，记录状态与日志，返回 ServerStatus。
  - stop_server：禁用看门狗、清空上次配置、停止进程并复位状态。
  - restart_server：先停止再启动，带短暂延时避免端口占用。
  - get_server_status：返回当前状态并计算运行时长。
  - get_available_backends：在多目录中探测后端可执行文件，返回 BackendInfo 列表。
  - check_backend_version_cmd：调用后端 --version 获取版本信息。
  - get_server_logs：返回最近 N 行日志。
  - set_watchdog/get_watchdog_status：控制与查询看门狗。
  - download_backend：占位实现。
- 异步与事件：
  - 启动后为 stdout/stderr 启动读取协程，emit 日志事件。
  - 进程退出检测与清理，emit 崩溃事件。
- 错误处理：路径不存在、进程启动失败、读取/解析失败均返回字符串错误。

```mermaid
sequenceDiagram
participant FE as "前端"
participant TS as "server.ts"
participant TAURI as "invoke_handler"
participant CMD as "server.rs 命令"
participant PROC as "server_process.rs"
participant WDG as "watchdog.rs"
FE->>TS : startServer(config)
TS->>TAURI : invoke("start_server", {config})
TAURI->>CMD : start_server(app,state,config)
CMD->>PROC : start_process(app,state,config)
PROC-->>TAURI : ServerStatus
TAURI-->>TS : ServerStatus
TS-->>FE : 返回状态
Note over PROC : 后台读取 stdout/stderr 并 emit "server-log"
WDG-->>FE : 定期检查进程并 emit "server-watchdog"/"server-crashed"
```

图表来源
- [src-tauri/src/commands/server.rs:12-58](file://src-tauri/src/commands/server.rs#L12-L58)
- [src-tauri/src/services/server_process.rs:260-325](file://src-tauri/src/services/server_process.rs#L260-L325)
- [src-tauri/src/services/server_process.rs:434-574](file://src-tauri/src/services/server_process.rs#L434-L574)
- [src-tauri/src/services/watchdog.rs:16-110](file://src-tauri/src/services/watchdog.rs#L16-L110)

章节来源
- [src-tauri/src/commands/server.rs:12-150](file://src-tauri/src/commands/server.rs#L12-L150)
- [src-tauri/src/services/server_process.rs:14-107](file://src-tauri/src/services/server_process.rs#L14-L107)
- [src-tauri/src/services/server_process.rs:260-597](file://src-tauri/src/services/server_process.rs#L260-L597)
- [src-tauri/src/services/watchdog.rs:16-121](file://src-tauri/src/services/watchdog.rs#L16-L121)

### 模型管理（models）
- 功能：扫描目录下的 GGUF 文件、解析模型信息、检测配套视觉模型（mmproj）。
- 数据结构：
  - ModelInfo：路径、文件名、字节大小、显示大小、量化、参数规模、架构、是否有 mmproj、最后修改时间。
- 算法要点：
  - 递归扫描目录，收集 .gguf 文件。
  - 二进制解析 GGUF 头部，提取架构、名称、量化版本等元数据。
  - 从文件名推断量化与参数规模。
  - 检测同目录下包含 mmproj 的其他 GGUF 文件作为配套视觉模型。
- 命令：
  - scan_models：返回模型列表（按文件名排序）。
  - get_model_info：返回单个模型详情。
  - detect_mmproj：返回配套 mmproj 路径或空。
- 错误处理：目录/文件不存在、读取元数据失败、解析 GGUF 失败均返回字符串错误；单文件解析失败不影响整体扫描。

```mermaid
flowchart TD
Start(["scan_models 入口"]) --> CheckDir["校验目录存在且为目录"]
CheckDir --> |否| Err["返回错误"]
CheckDir --> |是| Scan[".gguf 文件递归扫描"]
Scan --> Build["逐个构建 ModelInfo<br/>解析 GGUF/推断量化/参数/mmproj"]
Build --> Sort["按文件名排序"]
Sort --> Done(["返回模型列表"])
Err --> Done
```

图表来源
- [src-tauri/src/commands/models.rs:420-448](file://src-tauri/src/commands/models.rs#L420-L448)
- [src-tauri/src/commands/models.rs:381-415](file://src-tauri/src/commands/models.rs#L381-L415)
- [src-tauri/src/commands/models.rs:158-229](file://src-tauri/src/commands/models.rs#L158-L229)

章节来源
- [src-tauri/src/commands/models.rs:10-469](file://src-tauri/src/commands/models.rs#L10-L469)

### 下载管理（download）
- 功能：HuggingFace 模型搜索与文件列表、断点续传下载、任务暂停/恢复/取消、任务状态查询。
- 数据结构：
  - HfModelResult/HfFileInfo：模型/文件元数据与能力标签推断。
  - DownloadTask：任务 ID、URL、目标路径、总大小、已下载、进度百分比、速度、状态、错误信息。
- 命令：
  - search_hf_models：调用 HF API，解析并返回模型列表（含能力标签）。
  - get_hf_model_files：获取模型文件清单（过滤 .gguf）。
  - start_download：创建任务、生成 UUID、支持断点续传、后台协程下载、周期性 emit 进度事件。
  - pause_download/resume_download/cancel_download：令牌取消、重新启动下载、移除任务。
  - get_download_tasks：返回当前任务快照。
- 异步与事件：
  - 下载协程周期性 emit "download-progress" 事件，携带进度与速度。
  - 支持取消令牌，优雅中断。
- 错误处理：HTTP 请求失败、响应格式异常、文件写入失败、重命名失败等均返回字符串错误。

```mermaid
sequenceDiagram
participant FE as "前端"
participant TS as "download.ts"
participant TAURI as "invoke_handler"
participant CMD as "download.rs 命令"
participant ST as "DownloadState"
participant DL as "download_worker"
FE->>TS : startDownload(url, targetDir, filename)
TS->>TAURI : invoke("start_download", {url,targetDir,filename})
TAURI->>CMD : start_download(...)
CMD->>ST : 创建任务与取消令牌
CMD->>DL : spawn(download_worker)
DL-->>FE : 周期性 emit "download-progress"
FE->>TS : pause/resume/cancel(taskId)
TS->>TAURI : invoke("pause/resume/cancel", {taskId})
TAURI->>CMD : pause/resume/cancel
CMD->>ST : 取消令牌/移除任务
```

图表来源
- [src-tauri/src/commands/download.rs:247-320](file://src-tauri/src/commands/download.rs#L247-L320)
- [src-tauri/src/commands/download.rs:322-530](file://src-tauri/src/commands/download.rs#L322-L530)
- [src/services/download.ts:12-30](file://src/services/download.ts#L12-L30)

章节来源
- [src-tauri/src/commands/download.rs:14-635](file://src-tauri/src/commands/download.rs#L14-L635)
- [src/services/download.ts:1-31](file://src/services/download.ts#L1-L31)

### GPU 监控（gpu）
- 功能：查询 GPU 信息、启动/停止监控、周期性 emit 监控事件。
- 数据结构：
  - GpuInfo：索引、名称、显存总量/使用/空闲、利用率、温度、驱动版本、状态。
  - GpuMonitorData：GPU 列表、是否检测到 NVIDIA/Vulkan、时间戳。
- 命令：
  - get_gpu_info：优先返回缓存数据，否则采集一次。
  - start_gpu_monitor：启动后台协程，每 2 秒采集一次并 emit "gpu-update"。
  - stop_gpu_monitor：停止监控。
- 异步与事件：监控协程持有 Atomic 标志与 Mutex 缓存，emit 事件到前端。
- 错误处理：nvidia-smi/vulkaninfo 执行失败时记录状态但不中断流程。

章节来源
- [src-tauri/src/commands/gpu.rs:9-218](file://src-tauri/src/commands/gpu.rs#L9-L218)

### 语音处理（voice）
- 功能：检测语音依赖、开始/停止录音、转写音频（Whisper）、文本转语音（TTS）、播放音频。
- 数据结构：
  - VoiceConfig：Whisper 模型、TTS 开关、语言、语速、模式、声音克隆路径、TTS 声音名。
  - VoiceStatus：Whisper/TTS 准备状态、是否录音/播放中。
  - VoiceDepsStatus：Python/包/ffmpeg 可用性与缺失项。
- 命令：
  - get_voice_status：快速检测依赖与状态。
  - start_recording：准备临时文件并维护录音会话状态。
  - stop_recording：可选接收前端 base64 音频，调用 Whisper 脚本转写，返回文本。
  - speak_text：调用 TTS 脚本生成音频并跨平台播放。
  - stop_speaking：标记停止播放。
  - check_voice_dependencies：检测 Python、faster-whisper、edge-tts、ffmpeg。
- 异步与事件：录音/播放状态通过全局状态管理；播放通过系统命令实现跨平台。
- 错误处理：脚本执行失败、路径无效、依赖缺失均返回字符串错误。

章节来源
- [src-tauri/src/commands/voice.rs:26-463](file://src-tauri/src/commands/voice.rs#L26-L463)

### 搜索功能（search）
- 功能：网络搜索与上下文格式化。
- 数据结构：
  - SearchResult：标题、URL、摘要。
- 命令：
  - web_search：调用 DuckDuckGo HTML 搜索，解析结果。
  - format_search_context：将搜索结果格式化为对话上下文字符串。
- 错误处理：HTTP 请求失败、状态码非成功、HTML 解析失败均返回字符串错误。

章节来源
- [src-tauri/src/commands/search.rs:6-137](file://src-tauri/src/commands/search.rs#L6-L137)

### 前端集成与数据流（Zustand）
- 服务器状态：useServerStore 维护 ServerStatus、ServerConfig、后端列表、GPU 列表、日志、看门狗状态与加载态；通过服务层调用原生命令，事件驱动更新。
- 模型状态：useModelStore 维护模型列表、选中模型、档案、视图模式与扫描状态；持久化部分状态。
- 事件订阅：前端监听 "server-log"、"server-crashed"、"server-watchdog"、"gpu-update"、"download-progress" 等事件，更新 store。

```mermaid
stateDiagram-v2
[*] --> Idle
Idle --> Loading : "start/stop/restart"
Loading --> Running : "状态更新"
Loading --> Stopped : "停止/错误"
Running --> Monitoring : "启动监控"
Monitoring --> Running : "监控中"
Running --> Crashed : "进程退出"
Crashed --> Restarting : "看门狗重启"
Restarting --> Running : "重启成功"
Restarting --> Stopped : "重启失败"
```

图表来源
- [src/services/server.ts:16-64](file://src/services/server.ts#L16-L64)
- [src/store/useServerStore.ts:31-111](file://src/store/useServerStore.ts#L31-L111)

章节来源
- [src/services/server.ts:1-65](file://src/services/server.ts#L1-L65)
- [src/services/models.ts:1-27](file://src/services/models.ts#L1-L27)
- [src/services/download.ts:1-31](file://src/services/download.ts#L1-L31)
- [src/store/useServerStore.ts:1-112](file://src/store/useServerStore.ts#L1-L112)
- [src/store/useModelStore.ts:1-76](file://src/store/useModelStore.ts#L1-L76)

## 依赖关系分析
- 原生依赖：tauri、shell/fs/http/process 插件、reqwest、tokio、scraper、uuid、futures-util、tokio-util、urlencoding、chrono、clap。
- 前端依赖：@tauri-apps/api/core 用于 invoke，Zustand 用于状态管理。

```mermaid
graph LR
C["commands/*"] --> S["services/*"]
S --> P["server_process.rs"]
S --> W["watchdog.rs"]
L["lib.rs"] --> C
L --> P
L --> W
FE["src/services/*"] --> L
FE --> Z["src/store/*"]
```

图表来源
- [src-tauri/src/lib.rs:1-76](file://src-tauri/src/lib.rs#L1-L76)
- [src-tauri/src/commands/mod.rs:1-8](file://src-tauri/src/commands/mod.rs#L1-L8)
- [src-tauri/Cargo.toml:15-32](file://src-tauri/Cargo.toml#L15-L32)

章节来源
- [src-tauri/Cargo.toml:15-32](file://src-tauri/Cargo.toml#L15-L32)
- [src-tauri/tauri.conf.json:1-40](file://src-tauri/tauri.conf.json#L1-L40)

## 性能考量
- 异步与并发：命令与服务广泛使用 tokio spawn 与 Mutex/Arc，避免阻塞主线程。
- 流式下载：基于 reqwest 流式读取与分块写入，降低内存峰值。
- 日志缓冲：服务端日志采用固定容量双端队列，避免无限增长。
- 监控频率：GPU 监控每 2 秒一次，事件驱动更新，减少轮询开销。
- 进程管理：启动时隐藏控制台窗口标志，避免 Windows 控制台闪烁。

## 故障排查指南
- 服务器启动失败
  - 检查后端/模型路径是否存在。
  - 查看 "server-crashed" 事件与最近日志。
  - 确认端口未被占用。
- 下载异常
  - 检查网络连通性与 URL 正确性。
  - 查看 "download-progress" 事件中的错误字段。
  - 确认目标目录可写。
- GPU 监控无数据
  - 确认 nvidia-smi/vulkaninfo 可用。
  - 检查 start_gpu_monitor 是否已调用。
- 语音功能不可用
  - 使用 check_voice_dependencies 检查缺失依赖。
  - 确认 Python/faster-whisper/edge-tts/ffmpeg 安装正确。
- 看门狗重启循环
  - 检查 set_watchdog 是否被外部调用关闭。
  - 查看 "server-watchdog" 事件提示。

章节来源
- [src-tauri/src/services/server_process.rs:402-428](file://src-tauri/src/services/server_process.rs#L402-L428)
- [src-tauri/src/commands/download.rs:343-530](file://src-tauri/src/commands/download.rs#L343-L530)
- [src-tauri/src/commands/gpu.rs:173-217](file://src-tauri/src/commands/gpu.rs#L173-L217)
- [src-tauri/src/commands/voice.rs:330-366](file://src-tauri/src/commands/voice.rs#L330-L366)
- [src-tauri/src/services/watchdog.rs:16-110](file://src-tauri/src/services/watchdog.rs#L16-L110)

## 结论
该 Tauri 应用通过模块化的命令与服务设计，实现了从模型扫描、服务器控制、下载管理、GPU 监控到语音处理与网络搜索的完整桌面端本地大模型工作流。前端通过 invoke 与事件系统与原生层解耦，Zustand 状态管理保证了 UI 的一致性与可维护性。建议后续完善下载后端占位实现、增强错误恢复与重试策略，并持续优化监控与日志的性能与可观测性。

## 附录
- 命令注册清单（来自 lib.rs 的 invoke_handler）
  - 配置：get_settings、save_settings、get_model_profile、save_model_profile、get_all_profiles
  - 服务器：start_server、stop_server、restart_server、get_server_status、get_available_backends、check_backend_version_cmd、get_server_logs、set_watchdog、get_watchdog_status、download_backend
  - 模型：scan_models、get_model_info、detect_mmproj
  - GPU：get_gpu_info、start_gpu_monitor、stop_gpu_monitor
  - 下载：search_hf_models、get_hf_model_files、start_download、pause_download、resume_download、cancel_download、get_download_tasks
  - 搜索：web_search、format_search_context
  - 语音：get_voice_status、start_recording、stop_recording、speak_text、stop_speaking、check_voice_dependencies

章节来源
- [src-tauri/src/lib.rs:29-73](file://src-tauri/src/lib.rs#L29-L73)