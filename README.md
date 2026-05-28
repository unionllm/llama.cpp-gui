# UnioLLM — llama.cpp GUI

<div align="center">

**The professional's desktop for local AI inference**

[![Windows](https://img.shields.io/badge/Windows-10%2F11-00a98f?style=flat-square)](https://github.com/unionllm/llama.cpp-gui/releases)
[![License](https://img.shields.io/badge/license-MIT-00a98f?style=flat-square)](LICENSE)
[![GitHub release](https://img.shields.io/github/v/release/unionllm/llama.cpp-gui?style=flat-square&color=00a98f)](https://github.com/unionllm/llama.cpp-gui/releases)
[![CI/CD](https://img.shields.io/github/actions/workflow/status/unionllm/llama.cpp-gui/.github/workflows/ci.yml?style=flat-square&color=00a98f)](https://github.com/unionllm/llama.cpp-gui/actions)

</div>

UnioLLM is a professional-grade desktop client for [llama.cpp](https://github.com/ggerganov/llama.cpp). It wraps the power of local LLM inference in a native, beautiful interface — with real-time GPU monitoring, multi-backend orchestration, voice chat, and model management that Ollama and LM Studio don't offer.

<div align="center">
  <img src="assets/screenshots/LLM Server-model.png" alt="Server Control & Model Loading" width="48%" />
  <img src="assets/screenshots/Chat.png" alt="Chat Interface" width="48%" />
</div>
<div align="center">
  <img src="assets/screenshots/LLM Server-config.png" alt="Server Configuration" width="48%" />
  <img src="assets/screenshots/Models-LocalModels.png" alt="Model Management" width="48%" />
</div>

> **Note:** Screenshots coming soon. In the meantime, check the [demo script](docs/demo-script.md) for a feature walkthrough.

## Features

### 🖥️ Inference Engine Management
- Auto-detect CUDA / Vulkan / ROCm environments
- Multi-backend branch management: Official, MTP (Multi-Token Prediction), TurboQuant, BeeLlama, AtomicChat
- One-click download, switch, and configure different llama-server builds
- Crash watchdog with auto-restart

### 💬 Smart Chat
- Streaming SSE output with Chain-of-Thought display
- Custom system prompts and generation parameters (Temperature, Top-P, Top-K)
- Markdown rendering with syntax highlighting (22 languages)
- Web search augmentation (DuckDuckGo integration)
- Image attachment support for multimodal models

### 📊 Monitoring Dashboard
- **Real-time GPU monitoring**: VRAM usage, utilization, temperature (nvidia-smi)
- **System resource monitor**: CPU, memory, disk, network I/O
- Runtime model information (context length, parameter count, etc.)

### 🤖 Model Management
- Local GGUF model scanning with metadata extraction
- Hugging Face & ModelScope dual-platform search and one-click download
- Model configuration profiles — save and switch between setups
- Download manager with resume support

### 🎤 Voice Conversation
- Speech input via faster-whisper
- Speech output via edge-tts
- Multi-language and voice support

### 🎨 Interface
- Three themes: Dark, Light, and Matrix
- Chinese / English bilingual interface
- Virtual scrolling for smooth performance with thousands of messages
- Keyboard shortcuts for power users

## Why UnioLLM?

| Feature | UnioLLM | Ollama | LM Studio | Jan |
|---------|---------|--------|-----------|-----|
| **Open Source** | ✅ MIT | ✅ MIT | ❌ Closed | ✅ Apache 2.0 |
| **Installer Size** | ~10 MB (Tauri) | ~500 MB | ~300 MB (Electron) | ~300 MB (Electron) |
| **GPU Monitoring** | ✅ Real-time dashboard | ❌ | ❌ Basic | ❌ |
| **Multi-Backend Mgmt** | ✅ 5 branches | ❌ | ❌ | ❌ |
| **Voice Chat** | ✅ STT + TTS | ❌ | ❌ | ❌ |
| **ModelScope (CN)** | ✅ | ❌ | ❌ | ❌ |
| **Watchdog** ✅ Auto-restart | ❌ | ❌ | ❌ |
| **Web Search** | ✅ DuckDuckGo | ❌ | ❌ | ❌ |
| **Cross-Platform** | ⏳ Windows now | ✅ | ✅ | ✅ |

## Quick Start

### Download

Download the latest installer from the [Releases page](https://github.com/uniollm/uniollm/releases).

**Requirements:**
- Windows 10/11 (64-bit)
- [llama.cpp](https://github.com/ggerganov/llama.cpp) build with CUDA / Vulkan support (can be downloaded from within the app)
- GGUF format model files

### Development

```bash
# Prerequisites: Node.js 18+, Rust 1.70+
npm install
npm run tauri:dev
```

### Build

```bash
npm run tauri:build
# Artifact: src-tauri/target/release/bundle/
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18 + TypeScript + Vite 5 |
| **UI Library** | MUI v9 (Material UI) |
| **State Management** | Zustand |
| **Desktop Framework** | Tauri 2 |
| **Backend** | Rust (Tokio + reqwest) |
| **Markdown** | React Markdown + react-syntax-highlighter (22 langs) |
| **Virtual Scroll** | @tanstack/react-virtual |

## Project Structure

```
uniollm/
├── src/                    # React frontend
│   ├── components/         # UI components
│   ├── store/              # Zustand state
│   ├── services/           # API services
│   ├── types/              # TypeScript types
│   ├── i18n/               # Internationalization
│   └── theme/              # Theme config
├── src-tauri/              # Tauri / Rust backend
│   ├── src/
│   │   ├── commands/       # Tauri commands
│   │   └── services/       # Backend services
│   └── Cargo.toml
├── enterprise/             # 🔒 Proprietary Pro features
├── public/                 # Static assets
└── .github/                # CI/CD + community templates
```

## Open Source Model

UnioLLM uses an **Open Core** licensing model:

| Component | License | Description |
|-----------|---------|-------------|
| **Core Application** | [MIT](LICENSE) | All code in `src/`, `src-tauri/`, `public/` — fully open source |
| **Enterprise Features** | [Proprietary](enterprise/LICENSE.proprietary) | `enterprise/` directory — Pro/Team/Enterprise features |

The MIT-licensed core includes the full chat interface, model management, GPU monitoring, voice chat, and server control. Enterprise features (advanced voice engine, usage analytics, team collaboration, SSO) are available under a commercial license.

[View Edition Comparison →](enterprise/EDITION.md)

## Roadmap

- [x] Windows desktop app
- [ ] macOS support
- [ ] Linux support
- [ ] RAG (Retrieval-Augmented Generation)
- [ ] MCP server integration
- [ ] Multi-model concurrent inference
- [ ] Usage analytics dashboard (Pro)
- [ ] Team collaboration (Team)
- [ ] Enterprise SSO / LDAP (Enterprise)

## Contributing

We welcome contributions! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

- [Bug Reports](https://github.com/unionllm/llama.cpp-gui/issues)
- [Feature Requests](https://github.com/unionllm/llama.cpp-gui/issues)
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security Policy](SECURITY.md)

## License

- **Core**: [MIT](LICENSE) © 2026 UnioLLM Contributors
- **Enterprise**: Proprietary — see [enterprise/LICENSE.proprietary](enterprise/LICENSE.proprietary)

---

<p align="center">Made with ❤️ for the local AI community</p>
