# LlampDesk UI 设计交付文档

## 项目概述

**产品名称**: LlampDesk  
**交付日期**: 2026-05-23  
**设计目标**: 将原有的 Matrix 终端风格 UI 升级为现代、简洁、精致的桌面客户端界面，融合 Apple/macOS 质感与 ChatGPT 的对话清晰度。

---

## 一、设计系统 (Design System)

### 1.1 设计理念
- **Content First**: UI 边框和装饰应当隐退，内容才是核心
- **Consistency**: 全应用使用统一的间距、圆角和色彩逻辑
- **Feedback**: 每个用户操作都有可见的反馈
- **Efficiency**: 支持键盘操作、清晰的 CTA、最少点击完成任务
- **Trust**: 服务器状态始终可见，错误信息友好且有帮助

### 1.2 色彩体系

#### Dark Mode (默认)
| Token | 值 | 用途 |
|-------|-----|------|
| Background | `#0f0f0f` | 应用主背景 |
| Surface | `#1a1a1a` | 卡片、面板、浮层 |
| Surface Hover | `#222222` | 悬浮状态 |
| Border | `rgba(255,255,255,0.08)` | 分割线、卡片边框 |
| Primary Text | `#ececec` | 标题、主要内容 |
| Secondary Text | `#8e8e8e` | 描述、元信息 |
| Tertiary Text | `#666666` | 占位符、禁用文本 |
| Accent | `#0d9373` | 主操作、用户气泡、激活态 |
| Accent Hover | `#0a7559` | Accent 悬浮态 |
| Error | `#ef4444` | 错误、危险操作 |
| Warning | `#f59e0b` | 警告 |
| Success | `#10b981` | 成功状态 |

#### Light Mode
| Token | 值 | 用途 |
|-------|-----|------|
| Background | `#ffffff` | 应用主背景 |
| Surface | `#f9f9f9` | 卡片、面板 |
| Border | `rgba(0,0,0,0.08)` | 分割线、边框 |
| Primary Text | `#1a1a1a` | 标题、主要内容 |
| Secondary Text | `#6b6b6b` | 描述、元信息 |
| Tertiary Text | `#9ca3af` | 占位符、禁用文本 |
| Accent | `#0d9373` | 与 Dark Mode 保持一致 |

### 1.3 字体体系
- **主字体**: `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", "Microsoft YaHei", sans-serif`
- **代码字体**: `"SF Mono", "Fira Code", "Source Code Pro", Consolas, monospace`
- **字重**: 常规 400，标题 600，按钮/标签 500

### 1.4 间距与圆角
- **基础单位**: 4px
- **圆角**: sm(6px) / md(10px) / lg(14px) / xl(18px)
- **阴影策略**: 扁平设计，深度通过边框亮度体现，不使用强烈阴影

### 1.5 组件规范

#### 按钮
- 圆角 8px，字号 14px，字重 500
- Primary: Accent 背景 + 白色文字
- Secondary/Ghost: 透明背景 + 主文字色 + 1px 边框
- 过渡: 150ms ease

#### 卡片/面板
- 圆角 12-14px，Surface 背景色
- 边框: 1px solid Border 颜色
- 无阴影（扁平）

#### 输入框
- 圆角 10px，Surface 背景
- Focus: 1px Accent 边框 + 3px Accent 外发光环

#### 侧边栏导航
- 宽 260px(展开) / 64px(收起)
- 选中项: 圆角 pill(8px)，Accent Light 背景
- 图标 20px，文字 14px/500

#### 聊天气泡
- 用户: 右对齐，Accent 背景，白色文字，圆角 14px（右下直角）
- 助手: 左对齐，Surface 背景，主文字色，圆角 14px（左下直角）
- 最大宽度 80%

---

## 二、页面级设计说明

### 2.1 Chat 页面
- **布局**: 左侧会话列表（可折叠）+ 右侧消息区
- **消息区**: 顶部工具栏（显示当前会话标题、操作按钮）+ 消息列表 + 底部输入区
- **输入区**: 圆角容器，带附件按钮、文本域、发送/停止按钮
- **空状态**: 居中显示 Logo 图标 + "开始新对话" 提示

### 2.2 Server Control 页面
- **布局**: 顶部状态栏 + 左右分栏（左侧配置 400px，右侧监控+日志）
- **状态栏**: 状态指示灯（呼吸动画）+ 模型信息 + 控制按钮组
- **监控卡片**: 系统监控(CPU/内存/磁盘) + Token 速度统计
- **日志面板**: 等宽字体，错误红色、警告橙色、普通灰色，支持搜索和自动滚动

### 2.3 Model Manager 页面
- **布局**: Tab 切换（本地模型 / 在线下载 / 后端管理）
- **本地模型**: 工具栏 + 列表/网格视图 + 右侧配置面板
- **在线下载**: 搜索框 + 筛选面板 + 模型结果卡片（可展开查看文件列表）

### 2.4 Settings 页面
- **布局**: 居中容器(max-width 800px)，顶部 Tab 导航
- **区块**: 通用设置 / 服务器设置 / API 文档 / 关于

---

## 三、实现清单

### 3.1 已完成的文件修改

| 文件路径 | 改动内容 |
|---------|---------|
| `src/theme/index.ts` | 完全重写主题系统，定义 lightTheme / darkTheme，统一组件覆盖样式 |
| `src/App.tsx` | 移除 Matrix 全局样式和 MatrixRain 组件引用 |
| `src/components/Layout/AppLayout.tsx` | 移除 MatrixRain 背景，更新退出对话框样式为现代风格 |
| `src/components/Layout/Sidebar.tsx` | 全新侧边栏设计，带 Logo、圆角导航项、主题感知颜色 |
| `src/components/Layout/Header.tsx` | 移除终端字体和闪烁光标，改为简洁标题栏 |
| `src/components/Chat/MessageList.tsx` | 更新空状态设计，调整边距 |
| `src/components/Chat/MessageBubble.tsx` | 全新气泡样式，去除绿色发光效果，使用 Accent/Surface 配色 |
| `src/components/Chat/ChatInput.tsx` | 圆角输入容器，focus ring 效果，主题色发送按钮 |
| `src/components/ServerControl/SystemMonitor.tsx` | 移除所有硬编码绿色，使用主题色和 MUI 标准进度条 |
| `src/components/ServerControl/GpuMonitor.tsx` | 更新卡片样式，移除 Matrix 边框和发光效果 |
| `src/components/ServerControl/ServerLogs.tsx` | 日志背景改为中性色，支持错误/警告/普通三级颜色 |
| `src/components/ServerControl/ServerControlPage.tsx` | 错误对话框改为现代风格 |
| `src/components/ServerControl/ServerConfigForm.tsx` | 修复硬编码绿色为 theme primary |
| `src/components/ModelManager/OnlineDownloadTab.tsx` | 完全重写为现代风格，去除所有硬编码 Matrix 颜色 |

### 3.2 设计决策记录

1. **Accent 色选择 `#0d9373`**: 介于 ChatGPT 的标志性青绿和 Cursor 的科技感之间，在深色和浅色模式下均有良好可读性。
2. **不使用阴影表达层级**: 采用边框亮度差异（深色模式下边框略亮，浅色模式下边框略暗）来区分层级，保持界面扁平干净。
3. **保留代码字体**: 日志和代码块仍使用等宽字体栈，但主界面完全使用系统无衬线字体。
4. **滚动条统一**: 8px 宽度，半透明 thumb，所有页面保持一致。

---

## 四、后续开发建议

### 4.1 可继续优化的方向
1. **动画细化**: 消息入场可增加 fade-in + translateY(4px) 动画
2. **响应式**: 当前设计以桌面端为主，可针对较小窗口（< 900px）优化 Sidebar 行为
3. **图标系统**: 当前使用 MUI Icons，如需更精致的视觉可引入 Lucide 或 Heroicons
4. **语音/特效页面**: 本次未涉及 `src/components/Voice` 和 `src/components/Effects`，建议按相同设计系统统一改造

### 4.2 已知限制
- MatrixRain 组件 (`src/components/Effects/MatrixRain.tsx`) 仍保留在代码库中但已移除引用，如确定不再需要可安全删除
- 部分深层组件（如下载队列、模型配置面板）未在本次改动中完全审查，建议使用时检查是否有残余的硬编码样式

---

## 五、快速验证

```bash
# 进入项目目录
cd C:\Users\Darwi\Desktop\llampdesk

# 安装依赖（如需要）
npm install

# 启动开发服务器预览新 UI
npm run dev

# 构建生产版本验证无错
npm run build
```

---

**交付方**: QoderWork UI Designer  
**项目路径**: `C:\Users\Darwi\Desktop\llampdesk`
