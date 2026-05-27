# LlampDesk Matrix 主题设计交付文档

## 项目概述

**产品名称**: LlampDesk
**交付日期**: 2026-05-23
**设计目标**: 在现代简洁 UI 基础上，新增一套可切换的 Matrix（黑客帝国）主题。每个板块均融入专属 Matrix 视觉元素，功能按钮具备霓虹发光风格，同时确保用户体验和交互不受风格化影响。

---

## 一、Matrix 主题设计系统

### 1.1 设计原则
- **氛围感优先于炫技**: 使用极暗背景 + 柔和绿色发光，而非刺眼的高对比度
- **可读性不可妥协**: 主文字色使用 `#00e676`（柔和绿），而非 `#00FF41`（刺眼绿）
- **交互状态完整保留**: hover、focus、disabled、active 状态全部可用，且带有绿色反馈
- **不阻挡操作**: Matrix 雨背景 Canvas 设置 `pointerEvents: none`，完全不干扰点击

### 1.2 色彩体系

| Token | 值 | 用途 |
|-------|-----|------|
| Background | `#050505` | 应用主背景（极深灰，非纯黑，降低视疲劳） |
| Surface | `#0a0a0a` | 卡片、面板、输入框背景 |
| Surface Hover | `#0f0f0f` | 悬浮状态 |
| Primary Green | `#00e676` | 主文字、按钮、图标 |
| Dim Green | `#00c853` | 次级文字、hover 状态 |
| Dark Green | `#009624` | 滚动条、暗色装饰 |
| Border | `rgba(0,230,118,0.12)` | 分割线、卡片边框 |
| Border Hover | `rgba(0,230,118,0.35)` | 悬浮边框 |
| Glow | `rgba(0,230,118,0.15)` | 微弱发光 |
| Glow Strong | `rgba(0,230,118,0.3)` | 强烈发光（按钮 hover） |
| Error | `#ff5252` | 错误（保持红色识别性） |
| Warning | `#ffd740` | 警告（保持黄色识别性） |

### 1.3 字体体系
- **主字体**: `"JetBrains Mono", "Fira Code", "Source Code Pro", "SF Mono", Consolas, "Courier New", "Microsoft YaHei", monospace`
- **关键决策**: 中文字体保留 `"Microsoft YaHei"` 回退，确保中文在等宽字体栈中仍保持可读性

### 1.4 全局特效

#### Matrix 雨背景 (`MatrixRain.tsx`)
- Canvas 绘制，使用日文片假名 + 字母数字混合字符
- 固定定位，覆盖整个视口
- `opacity: 0.08`，`speed: 0.6`，极其 subtle
- 帧率限制在 ~30fps，节省 CPU

#### 扫描线效果 (CSS)
- 日志终端区域叠加 `repeating-linear-gradient` 扫描线
- 透明度仅 `0.015`，几乎不可见但增强氛围

#### 全局滚动条
- `thumb`: `#009624`，`track`: `#050505`
- 宽度 6px，圆角

---

## 二、主题切换机制

### 2.1 状态管理
```typescript
// src/store/useAppStore.ts
export type ThemeMode = 'light' | 'dark' | 'matrix';
```
- `toggleTheme()` 循环切换三种模式
- 使用 `zustand persist` 持久化用户选择

### 2.2 主题动态加载
```typescript
// src/App.tsx
const theme = useMemo(() => {
  switch (themeMode) {
    case 'light': return lightTheme;
    case 'matrix': return matrixTheme;
    case 'dark': default: return darkTheme;
  }
}, [themeMode]);
```

### 2.3 切换入口
1. **Header 工具栏**: 点击主题切换图标（Matrix 模式下显示 `TerminalIcon`）
2. **Settings > 通用设置**: 下拉选择 "Matrix"

---

## 三、各板块 Matrix 专属元素

### 3.1 Chat 对话页

| 元素 | Matrix 表现 |
|------|------------|
| 顶部工具栏 | 绿色标题文字 + 绿色微光阴影 |
| 消息气泡-用户 | 直角终端风格（`2px 14px 2px 14px`）+ 绿色微光边框 + 暗绿底色 |
| 消息气泡-AI | 直角终端风格（`14px 2px 14px 2px`）+ 内嵌阴影 |
| 头像 | 方形圆角（4px）+ 绿色边框发光 |
| 输入框 | 深黑背景 + 绿色聚焦发光环 |
| 发送按钮 | 激活时绿色霓虹边框 + 外发光 |
| 附件标签 | 绿色边框 + 微绿底色 |
| 时间戳 | 前缀 `//` + 终端字体 |
| 空状态 | 终端图标闪烁 + `> 初始化会话链路...` |
| 服务器未运行提示 | `[WARN]` 前缀 + 绿色警告条 |

### 3.2 Server Control 服务控制页

| 元素 | Matrix 表现 |
|------|------------|
| 监控卡片标题 | `> SYSTEM_MONITOR` 终端前缀 |
| 卡片容器 | 绿色微光边框 + 霓虹阴影 |
| 进度条 | 绿色发光填充 |
| 统计标签 | 终端变量命名（`avg_speed`、`total_gen`）|
| GPU 卡片 | 绿色设备图标 + 利用率数字高亮 |
| 日志面板 | 标题 `> SYSTEM_LOGS` + 扫描线叠加 + 纯黑背景 |
| 日志底部栏 | `records: N`、`autoscroll=1` 终端格式 |
| 清除按钮 | 显示 `CLR` |

### 3.3 Model Manager 模型管理页

| 元素 | Matrix 表现 |
|------|------------|
| 搜索按钮 | 绿色霓虹发光边框 + 悬浮强光 |
| 筛选面板 | 绿色微光边框 |
| 能力标签前缀 | 显示 `cap:` 而非 "能力:" |
| 硬件推荐卡片 | 绿色灯泡图标 + 微光边框 |
| 结果卡片 | 悬浮时绿色发光 + 终端风格作者名/模型名配色 |
| 文件名 | 绿色文字 |
| 下载按钮 | 悬浮绿色发光 |
| 空状态 | `> 等待输入查询指令...` |
| 无结果 | `ERR: NO_MATCH` |

### 3.4 Settings 设置页

| 元素 | Matrix 表现 |
|------|------------|
| 主题下拉 | 新增 "Matrix" 选项 |

### 3.5 Layout 布局

| 元素 | Matrix 表现 |
|------|------------|
| Header 标题 | `> LlampDesk` + 闪烁光标动画 |
| 侧边栏选中项 | 绿色微光背景 + 左侧绿色边框 + 图标脉冲动画 |
| 侧边栏悬浮 | CSS 伪元素扫描线扫过效果 |
| 版本号 | 显示 `v2.0.0 // LOCAL_LLM` |

---

## 四、实现清单

### 4.1 新增文件

| 文件路径 | 说明 |
|---------|------|
| `src/theme/matrixTheme.ts` | Matrix 完整 MUI 主题定义（palette、typography、components）|
| `src/components/Effects/MatrixRain.tsx` | Canvas Matrix 雨动效组件 |

### 4.2 修改文件

| 文件路径 | 改动内容 |
|---------|---------|
| `src/store/useAppStore.ts` | `ThemeMode` 扩展为 `'light' \| 'dark' \| 'matrix'`，`toggleTheme` 三态循环 |
| `src/theme/index.ts` | 导出 `matrixTheme`、`matrixStyles`、`matrixMonoFontStack` |
| `src/App.tsx` | 动态主题选择 + Matrix 模式下渲染 `MatrixRain` + 注入全局 CSS |
| `src/components/Layout/Header.tsx` | Matrix 模式显示 `> LlampDesk` + 闪烁光标 + TerminalIcon |
| `src/components/Layout/Sidebar.tsx` | 终端字体、绿色选中发光、图标脉冲、扫描线悬浮、版本号 |
| `src/components/Chat/ChatPage.tsx` | Matrix 背景/边框/工具栏文字/服务器提示 |
| `src/components/Chat/ChatInput.tsx` | 输入框绿色聚焦环、附件标签、发送按钮霓虹、终端提示 |
| `src/components/Chat/MessageBubble.tsx` | 终端气泡、方形头像发光、内联代码绿底、时间戳 `//` 前缀 |
| `src/components/Chat/MessageList.tsx` | 空状态终端图标 + 初始化文本 |
| `src/components/ServerControl/SystemMonitor.tsx` | 卡片绿色发光边框、进度条发光、统计终端变量名 |
| `src/components/ServerControl/GpuMonitor.tsx` | GPU 卡片发光、利用率数字高亮、空状态终端警告 |
| `src/components/ServerControl/ServerLogs.tsx` | 终端标题、扫描线、纯黑背景、底部终端状态栏 |
| `src/components/ModelManager/OnlineDownloadTab.tsx` | 搜索按钮霓虹、筛选/推荐卡片发光、结果卡片终端风格 |
| `src/components/Settings/GeneralSettings.tsx` | 主题下拉增加 Matrix 选项 |

---

## 五、如何使用 / 验证

### 5.1 切换主题
**方式一（快捷）**: 点击顶部 Header 右侧的主题切换按钮，循环切换 Light / Dark / Matrix。

**方式二（设置）**: 进入 Settings > 通用设置 > 主题，选择 "Matrix"。

### 5.2 本地验证
```bash
# 进入项目目录
cd C:\Users\Darwi\Desktop\llampdesk

# 安装依赖（如需要）
npm install

# 启动开发服务器
npm run dev

# 构建验证（已通过）
npm run build
```

### 5.3 构建结果
- `tsc && vite build` 通过，无 TypeScript 错误
- 生产包大小约 1.58MB (gzip 502KB)

---

## 六、提交给 Qoder 开发的建议

### 6.1 代码已就绪
所有 Matrix 主题代码已直接写入项目源码，无需额外转交。Qoder 可以直接：
1. 拉取/复制 `C:\Users\Darwi\Desktop\llampdesk` 目录
2. 运行 `npm install && npm run build` 验证
3. 继续在此基础上迭代功能开发

### 6.2 如需生成补丁文件
```bash
# 在项目目录执行，生成 diff 供 review
git diff > matrix-theme-patch.diff
```

### 6.3 后续可扩展方向
1. **Matrix 雨配置**: 可在 Settings 中增加 Matrix 雨 opacity/speed 调节滑块
2. **更多特效**: 如打字机音效、CRT 曲线畸变滤镜（需权衡性能）
3. **自定义绿色**: 允许用户调节 Matrix 主色调的色相（青绿/黄绿/翠绿）

---

**交付方**: QoderWork UI Designer
**项目路径**: `C:\Users\Darwi\Desktop\llampdesk`
