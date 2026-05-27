# TypeScript 编码规范

<cite>
**本文引用的文件**
- [package.json](file://package.json)
- [tsconfig.json](file://tsconfig.json)
- [vite.config.ts](file://vite.config.ts)
- [src/main.tsx](file://src/main.tsx)
- [src/App.tsx](file://src/App.tsx)
- [src/types/chat.ts](file://src/types/chat.ts)
- [src/types/model.ts](file://src/types/model.ts)
- [src/store/useAppStore.ts](file://src/store/useAppStore.ts)
- [src/store/useChatStore.ts](file://src/store/useChatStore.ts)
- [src/components/Chat/ChatPage.tsx](file://src/components/Chat/ChatPage.tsx)
- [src/components/Chat/MessageList.tsx](file://src/components/Chat/MessageList.tsx)
- [src/services/chat.ts](file://src/services/chat.ts)
- [src/theme/index.ts](file://src/theme/index.ts)
- [src/i18n/index.ts](file://src/i18n/index.ts)
- [src-tauri/src/main.rs](file://src-tauri/src/main.rs)
</cite>

## 目录
1. [引言](#引言)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 引言
本规范面向 LlampDesk 前端 TypeScript/TSX 代码，旨在统一接口定义、类型声明与类型推断的使用方式，明确命名约定，强化类型安全实践（如非空断言、类型守卫、条件类型），规范错误处理模式（异常捕获、错误边界与用户友好提示），并提供代码组织规范（模块导入导出、命名空间与类型定义文件管理）。本文档以仓库现有实现为依据，结合编译器配置与工程脚本，给出可操作的指导原则。

## 项目结构
前端采用 Vite + React + TypeScript 技术栈，类型系统集中于 src/types 下，状态管理基于 Zustand（src/store），业务服务位于 src/services，UI 组件位于 src/components，主题与国际化分别在 src/theme 与 src/i18n。

```mermaid
graph TB
subgraph "构建与运行"
Vite["Vite 配置<br/>vite.config.ts"]
TSConf["TypeScript 配置<br/>tsconfig.json"]
Pkg["包管理与脚本<br/>package.json"]
end
subgraph "入口与应用"
Main["应用入口<br/>src/main.tsx"]
App["根组件<br/>src/App.tsx"]
end
subgraph "类型系统"
TypesChat["聊天类型<br/>src/types/chat.ts"]
TypesModel["模型类型<br/>src/types/model.ts"]
end
subgraph "状态管理"
StoreApp["应用状态<br/>src/store/useAppStore.ts"]
StoreChat["聊天状态<br/>src/store/useChatStore.ts"]
end
subgraph "业务服务"
SvcChat["聊天服务<br/>src/services/chat.ts"]
end
subgraph "UI 组件"
ChatPage["聊天页<br/>src/components/Chat/ChatPage.tsx"]
MsgList["消息列表<br/>src/components/Chat/MessageList.tsx"]
end
subgraph "主题与国际化"
Theme["主题<br/>src/theme/index.ts"]
I18N["国际化导出<br/>src/i18n/index.ts"]
end
Pkg --> Vite
Pkg --> TSConf
Vite --> Main
Main --> App
App --> Theme
App --> StoreApp
ChatPage --> StoreChat
ChatPage --> SvcChat
MsgList --> TypesChat
StoreChat --> TypesChat
SvcChat --> TypesChat
StoreApp --> StoreChat
```

图表来源
- [vite.config.ts:1-25](file://vite.config.ts#L1-L25)
- [tsconfig.json:1-23](file://tsconfig.json#L1-L23)
- [package.json:1-37](file://package.json#L1-L37)
- [src/main.tsx:1-10](file://src/main.tsx#L1-L10)
- [src/App.tsx:1-17](file://src/App.tsx#L1-L17)
- [src/types/chat.ts:1-37](file://src/types/chat.ts#L1-L37)
- [src/types/model.ts:1-30](file://src/types/model.ts#L1-L30)
- [src/store/useAppStore.ts:1-48](file://src/store/useAppStore.ts#L1-L48)
- [src/store/useChatStore.ts:1-167](file://src/store/useChatStore.ts#L1-L167)
- [src/components/Chat/ChatPage.tsx:1-247](file://src/components/Chat/ChatPage.tsx#L1-L247)
- [src/components/Chat/MessageList.tsx:1-86](file://src/components/Chat/MessageList.tsx#L1-L86)
- [src/services/chat.ts:1-201](file://src/services/chat.ts#L1-L201)
- [src/theme/index.ts:1-116](file://src/theme/index.ts#L1-L116)
- [src/i18n/index.ts:1-3](file://src/i18n/index.ts#L1-L3)

章节来源
- [package.json:1-37](file://package.json#L1-L37)
- [tsconfig.json:1-23](file://tsconfig.json#L1-L23)
- [vite.config.ts:1-25](file://vite.config.ts#L1-L25)
- [src/main.tsx:1-10](file://src/main.tsx#L1-L10)
- [src/App.tsx:1-17](file://src/App.tsx#L1-L17)

## 核心组件
- 类型系统：在 src/types 下集中定义接口与联合类型，如消息、附件、会话、聊天设置、模型信息等，确保跨模块一致的数据契约。
- 状态管理：使用 Zustand 创建独立 store，暴露方法式更新与选择器式订阅，避免全局污染。
- 业务服务：封装网络请求与流式解析逻辑，提供回调式事件（onChunk、onThinking、onDone、onError）。
- UI 组件：以函数组件为主，配合 hooks 使用 store 与服务层，保持职责单一。

章节来源
- [src/types/chat.ts:1-37](file://src/types/chat.ts#L1-L37)
- [src/types/model.ts:1-30](file://src/types/model.ts#L1-L30)
- [src/store/useAppStore.ts:1-48](file://src/store/useAppStore.ts#L1-L48)
- [src/store/useChatStore.ts:1-167](file://src/store/useChatStore.ts#L1-L167)
- [src/services/chat.ts:1-201](file://src/services/chat.ts#L1-L201)

## 架构总览
前端采用“组件-服务-状态-类型”分层，组件负责渲染与交互，服务负责数据获取与流式处理，状态管理负责数据持久化与共享，类型系统贯穿所有层次。

```mermaid
graph TB
UI["UI 组件<br/>ChatPage/MessageList"] --> Store["Zustand Store<br/>useChatStore/useAppStore"]
UI --> Service["业务服务<br/>chat.ts"]
Service --> API["外部 API<br/>/v1/chat/completions"]
Store --> Persist["本地持久化<br/>storage.ts(由 useChatStore 调用)"]
Types["类型定义<br/>types/chat.ts"] --- UI
Types --- Store
Types --- Service
```

图表来源
- [src/components/Chat/ChatPage.tsx:1-247](file://src/components/Chat/ChatPage.tsx#L1-L247)
- [src/components/Chat/MessageList.tsx:1-86](file://src/components/Chat/MessageList.tsx#L1-L86)
- [src/store/useChatStore.ts:1-167](file://src/store/useChatStore.ts#L1-L167)
- [src/services/chat.ts:1-201](file://src/services/chat.ts#L1-L201)
- [src/types/chat.ts:1-37](file://src/types/chat.ts#L1-L37)

## 详细组件分析

### 类型系统与接口定义
- 接口设计：优先使用接口表达对象契约，字段尽量显式标注基础类型与可选字段，避免 any。
- 联合类型：对枚举值（如角色、主题模式）使用字面量联合类型，提升编译期安全性。
- 类型复用：通过 Partial、Pick 等映射类型减少重复定义，增强可维护性。

```mermaid
classDiagram
class Message {
+string id
+("user"|"assistant"|"system") role
+string content
+string? thinking
+number timestamp
+Attachment[]? attachments
}
class Attachment {
+string id
+("image"|"file") type
+string name
+string path
+string? base64
}
class Conversation {
+string id
+string title
+Message[] messages
+number createdAt
+number updatedAt
+string? model
}
class ChatSettings {
+number temperature
+number topP
+number topK
+number maxTokens
+string systemPrompt
+boolean showThinking
+boolean enableThinking
+boolean enableWebSearch
}
Message --> Attachment : "可选关联"
Conversation "1" o-- "*" Message : "包含"
```

图表来源
- [src/types/chat.ts:1-37](file://src/types/chat.ts#L1-L37)

章节来源
- [src/types/chat.ts:1-37](file://src/types/chat.ts#L1-L37)
- [src/types/model.ts:1-30](file://src/types/model.ts#L1-L30)

### 状态管理（Zustand）
- 设计要点：将状态与派生逻辑分离，使用选择器订阅最小范围状态，减少重渲染。
- 方法式 API：通过 set/get 暴露方法，便于在组件中直接调用。
- 持久化：对关键状态进行局部持久化，避免全量存储。

```mermaid
sequenceDiagram
participant UI as "组件"
participant Store as "useChatStore"
participant Persist as "本地存储"
UI->>Store : "addMessage(conversationId, message)"
Store->>Store : "更新内存状态"
Store->>Persist : "保存到本地"
Persist-->>Store : "完成"
Store-->>UI : "状态变更通知"
```

图表来源
- [src/store/useChatStore.ts:104-121](file://src/store/useChatStore.ts#L104-L121)
- [src/store/useChatStore.ts:162-166](file://src/store/useChatStore.ts#L162-L166)

章节来源
- [src/store/useAppStore.ts:1-48](file://src/store/useAppStore.ts#L1-L48)
- [src/store/useChatStore.ts:1-167](file://src/store/useChatStore.ts#L1-L167)

### 业务服务（聊天）
- 请求封装：统一构造请求体，支持流式返回与 SSE 解析。
- 错误处理：区分网络错误、流中断、JSON 解析失败等场景，回调 onError 提示用户。
- 思维标签：对特殊标记进行切分与拼接，保证 UI 与服务解耦。

```mermaid
sequenceDiagram
participant UI as "ChatPage"
participant Svc as "sendMessage"
participant API as "后端服务"
participant UI2 as "UI 更新"
UI->>Svc : "sendMessage(options)"
Svc->>API : "POST /v1/chat/completions"
API-->>Svc : "SSE 流"
Svc->>UI2 : "onChunk(增量文本)"
Svc->>UI2 : "onThinking(思维片段)"
Svc->>UI2 : "onDone()"
Svc->>UI2 : "onError(错误信息)"
```

图表来源
- [src/components/Chat/ChatPage.tsx:61-129](file://src/components/Chat/ChatPage.tsx#L61-L129)
- [src/services/chat.ts:18-177](file://src/services/chat.ts#L18-L177)

章节来源
- [src/components/Chat/ChatPage.tsx:1-247](file://src/components/Chat/ChatPage.tsx#L1-L247)
- [src/services/chat.ts:1-201](file://src/services/chat.ts#L1-L201)

### 错误处理流程
- 网络层：检查响应状态与可读性，回退到文本描述，避免空响应导致崩溃。
- 流式层：识别 [DONE] 结束标记，处理缓冲区残留与部分标签匹配。
- 异常层：区分 AbortError 与其它错误，分别走正常结束或错误回调。

```mermaid
flowchart TD
Start(["进入 sendMessage"]) --> Build["构造请求体"]
Build --> Fetch["发起 fetch 请求"]
Fetch --> RespOK{"响应 ok?"}
RespOK --> |否| ErrText["读取错误文本并 onError"]
RespOK --> |是| Reader["获取流读取器"]
Reader --> ReaderOK{"读取器有效?"}
ReaderOK --> |否| ErrReader["提示无法获取流并 onError"]
ReaderOK --> |是| Loop["循环读取流"]
Loop --> Parse["按行解析 JSON"]
Parse --> Done{"遇到 [DONE]?"}
Done --> |是| Finish["触发 onDone 并结束"]
Done --> |否| Chunk["onChunk/ onThinking 分发"]
Chunk --> Loop
Loop --> Abort{"是否 Abort?"}
Abort --> |是| AbortDone["onDone 并返回"]
Abort --> |否| Catch["捕获异常并 onError"]
ErrText --> End(["结束"])
ErrReader --> End
Finish --> End
AbortDone --> End
Catch --> End
```

图表来源
- [src/services/chat.ts:42-177](file://src/services/chat.ts#L42-L177)

章节来源
- [src/services/chat.ts:1-201](file://src/services/chat.ts#L1-L201)

### 命名约定
- 变量与函数：采用小驼峰命名，语义清晰，避免缩写。
- 接口与类型：首字母大写，使用名词短语，如 Message、ChatSettings。
- 常量：全大写下划线，如 THINK_START_TAG。
- 组件：首字母大写，如 ChatPage、MessageList。
- 文件：与导出组件或主要类型同名，如 chat.ts、model.ts。

章节来源
- [src/types/chat.ts:1-37](file://src/types/chat.ts#L1-L37)
- [src/services/chat.ts:14-16](file://src/services/chat.ts#L14-L16)
- [src/components/Chat/ChatPage.tsx:19](file://src/components/Chat/ChatPage.tsx#L19)
- [src/components/Chat/MessageList.tsx:12](file://src/components/Chat/MessageList.tsx#L12)

### 类型安全实践
- 非空断言：谨慎使用，仅在明确存在性时使用，避免掩盖潜在问题。
- 类型守卫：利用字面量联合类型与条件判断，缩小类型范围，如角色守卫。
- 条件类型：对可选字段与可空值进行判空与 fallback，保证下游消费安全。
- 映射类型：使用 Partial、Pick 等减少样板代码，提升可维护性。

章节来源
- [src/store/useChatStore.ts:104-136](file://src/store/useChatStore.ts#L104-L136)
- [src/services/chat.ts:170-176](file://src/services/chat.ts#L170-L176)
- [src/components/Chat/ChatPage.tsx:43-51](file://src/components/Chat/ChatPage.tsx#L43-L51)

### 代码组织规范
- 模块导入导出：统一使用具名导出与按需导入，避免通配符导入。
- 命名空间：不使用命名空间，通过文件夹与模块名表达层级。
- 类型定义文件：集中于 src/types，组件内部仅使用 type import，避免运行时依赖。
- 组件与服务：组件只依赖 store 与 service，service 只依赖类型与外部 API。

章节来源
- [src/components/Chat/MessageList.tsx:5](file://src/components/Chat/MessageList.tsx#L5)
- [src/services/chat.ts:1](file://src/services/chat.ts#L1)
- [src/store/useChatStore.ts:2](file://src/store/useChatStore.ts#L2)

## 依赖关系分析
- 编译与运行：TypeScript 严格模式开启，禁止未使用变量与参数，强制一致大小写，禁用 emit。
- 构建工具：Vite 集成 React 插件，开发服务器配置 HMR 与忽略 Tauri 目录。
- 依赖生态：React、Material UI、Zustand、@tauri-apps 等。

```mermaid
graph LR
TS["TypeScript 严格模式<br/>tsconfig.json"] --> Build["Vite 构建<br/>vite.config.ts"]
Build --> Run["开发服务器<br/>HMR/Host"]
Run --> App["React 应用<br/>main.tsx/App.tsx"]
App --> Stores["Zustand Store<br/>useAppStore/useChatStore"]
App --> Services["业务服务<br/>chat.ts"]
Services --> Types["类型定义<br/>types/chat.ts"]
```

图表来源
- [tsconfig.json:14-18](file://tsconfig.json#L14-L18)
- [vite.config.ts:6-24](file://vite.config.ts#L6-L24)
- [src/main.tsx:1-10](file://src/main.tsx#L1-L10)
- [src/App.tsx:1-17](file://src/App.tsx#L1-L17)
- [src/store/useAppStore.ts:1-48](file://src/store/useAppStore.ts#L1-L48)
- [src/store/useChatStore.ts:1-167](file://src/store/useChatStore.ts#L1-L167)
- [src/services/chat.ts:1-201](file://src/services/chat.ts#L1-L201)
- [src/types/chat.ts:1-37](file://src/types/chat.ts#L1-L37)

章节来源
- [tsconfig.json:1-23](file://tsconfig.json#L1-L23)
- [vite.config.ts:1-25](file://vite.config.ts#L1-L25)
- [package.json:1-37](file://package.json#L1-L37)

## 性能考量
- 状态粒度：使用选择器订阅最小状态，避免不必要的重渲染。
- 流式处理：按行解析与增量更新，降低 UI 卡顿。
- 持久化策略：仅持久化必要字段，减少 IO 压力。
- 主题与字体：统一字体栈与组件样式覆盖，减少重复计算。

## 故障排查指南
- 服务器未启动：UI 层检测运行状态并在界面上提示，建议先启动后端服务再进行交互。
- 流中断：识别 AbortError 并优雅结束；其他异常转为用户可读错误信息。
- 响应异常：读取响应文本作为兜底，避免空响应导致解析失败。
- 模型与端口：后端 CLI 支持指定主机、端口与模型路径，确保端口未被占用且模型存在。

章节来源
- [src/components/Chat/ChatPage.tsx:224-239](file://src/components/Chat/ChatPage.tsx#L224-L239)
- [src/services/chat.ts:58-62](file://src/services/chat.ts#L58-L62)
- [src/services/chat.ts:170-176](file://src/services/chat.ts#L170-L176)
- [src-tauri/src/main.rs:14-38](file://src-tauri/src/main.rs#L14-L38)
- [src-tauri/src/main.rs:126-148](file://src-tauri/src/main.rs#L126-L148)

## 结论
本规范以仓库现有实现为基础，总结了类型系统、状态管理、业务服务与错误处理的最佳实践，并给出了命名约定与代码组织建议。遵循这些规范有助于提升代码一致性、可维护性与用户体验。

## 附录
- 主题与国际化：主题集中于 src/theme，国际化通过 useI18n 提供能力，类型导出集中在 src/i18n/index.ts。
- Tauri 集成：后端 Rust 主程序提供 CLI 参数与无头模式，前端通过本地端口访问 API。

章节来源
- [src/theme/index.ts:1-116](file://src/theme/index.ts#L1-L116)
- [src/i18n/index.ts:1-3](file://src/i18n/index.ts#L1-L3)
- [src-tauri/src/main.rs:40-51](file://src-tauri/src/main.rs#L40-L51)