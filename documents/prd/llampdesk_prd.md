# LlampDesk Product Requirements Document

## Elevator Pitch
LlampDesk is a sleek, native-feeling desktop client for running and chatting with local LLMs via llama.cpp. It wraps the power of local AI inference in a clean, modern interface that feels like ChatGPT or Claude, but runs entirely on your own hardware.

## Problem Statement
Existing local LLM tools are either command-line only, have dated UIs, or are buried inside complex IDEs. Users want a simple, beautiful desktop app to manage models, start/stop the inference server, and chat with their AI—without terminal commands.

## Target Audience
- AI enthusiasts running models locally
- Developers who need offline LLM access
- Privacy-conscious users avoiding cloud APIs
- Power users with capable GPUs who want a native desktop experience

## Platform Targets
- Desktop: Windows, macOS, Linux (via Tauri)
- Primary interaction: Mouse + Keyboard
- Window size: Responsive from 900x600 to fullscreen

## Feature List

### Core Features
1. **Chat Interface**
   - Multi-turn conversations with streaming responses
   - Conversation history sidebar with search/organization
   - Support for text, image, and file attachments
   - Chat parameter configuration (temperature, max tokens, etc.)
   - Markdown rendering with syntax highlighting
   - Token usage statistics

2. **Local Model Management**
   - Scan and browse local model files (.gguf)
   - Grid and list view modes
   - Model metadata display (parameters, quantization, size)
   - One-click model configuration
   - Online model download integration
   - Backend (llama-server binary) management

3. **Server Control**
   - Start/stop llama-server with live status
   - Real-time GPU monitoring (VRAM, utilization)
   - System resource monitoring (CPU, RAM)
   - Token generation speed tracking
   - Server logs viewer with auto-scroll
   - Watchdog auto-restart configuration
   - Smart error classification and suggestions

4. **Settings**
   - General: theme (dark/light), language (zh/en)
   - Server: default ports, directories, context size
   - API documentation reference
   - About / version info

### UX/UI Considerations

#### Chat Page
- Clean, centered conversation layout like ChatGPT
- Input area pinned to bottom with rounded container
- Send button changes to Stop during streaming
- Empty state with friendly prompt suggestions
- Smooth auto-scroll with user-scroll override

#### Sidebar
- Collapsible, icon + label navigation
- Current page highlighted with subtle pill background
- Compact but readable at collapsed state

#### Server Control
- Dashboard-style layout with status prominently displayed
- Monitor cards arranged in responsive grid
- Logs in monospace font with color-coded levels
- Error dialogs that explain problems in plain language

#### Model Manager
- Tabbed interface: Local / Downloads / Backends
- Local tab: toolbar + main view + optional config panel
- Visual distinction between model cards in grid view

#### Settings
- Centered, max-width container for readability
- Tabbed sections with clear hierarchy
- Save action with clear feedback

## Design Principles
- **Content first**: UI chrome should recede; content is king
- **Consistency**: Same spacing, radius, and color logic everywhere
- **Feedback**: Every action has a visible response
- **Efficiency**: Keyboard shortcuts, clear CTAs, minimal clicks
- **Trust**: Server status always visible; errors are helpful, not scary
