# LlampDesk Design System

## Overview
Modern, clean desktop UI blending Apple/macOS refinement with ChatGPT's conversational clarity. Emphasis on generous whitespace, subtle depth, and content-first hierarchy. Replaces the previous Matrix terminal aesthetic with a polished, professional tool appearance.

## Color Palette

### Dark Mode (Default)
| Token | Value | Usage |
|-------|-------|-------|
| Background | `#0f0f0f` | App background, main canvas |
| Surface | `#1a1a1a` | Cards, panels, elevated surfaces |
| Surface Hover | `#222222` | Hover state for surface elements |
| Surface Active | `#2a2a2a` | Active/pressed state |
| Border | `rgba(255,255,255,0.08)` | Dividers, card borders |
| Border Hover | `rgba(255,255,255,0.15)` | Hover borders |
| Primary Text | `#ececec` | Headings, primary content |
| Secondary Text | `#8e8e8e` | Descriptions, metadata |
| Tertiary Text | `#666666` | Placeholders, disabled text |
| Accent | `#0d9373` | Primary actions, user bubbles, active states |
| Accent Hover | `#0a7559` | Accent hover state |
| Accent Light | `rgba(13,147,115,0.15)` | Subtle accent backgrounds |
| Error | `#ef4444` | Errors, destructive actions |
| Warning | `#f59e0b` | Warnings, alerts |
| Success | `#10b981` | Success states, running indicators |
| Info | `#3b82f6` | Informational elements |

### Light Mode
| Token | Value | Usage |
|-------|-------|-------|
| Background | `#ffffff` | App background |
| Surface | `#f9f9f9` | Cards, panels |
| Surface Hover | `#f3f3f3` | Hover state |
| Surface Active | `#ebebeb` | Active state |
| Border | `rgba(0,0,0,0.08)` | Dividers, borders |
| Border Hover | `rgba(0,0,0,0.15)` | Hover borders |
| Primary Text | `#1a1a1a` | Headings, primary content |
| Secondary Text | `#6b6b6b` | Descriptions, metadata |
| Tertiary Text | `#9ca3af` | Placeholders, disabled |
| Accent | `#0d9373` | Primary actions (same as dark) |
| Accent Hover | `#0a7559` | Hover state |
| Accent Light | `rgba(13,147,115,0.10)` | Subtle backgrounds |

## Typography

### Font Stack
```
-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", "Microsoft YaHei", sans-serif, "Apple Color Emoji", "Segoe UI Emoji"
```

### Code Font Stack
```
"SF Mono", "Fira Code", "Source Code Pro", Consolas, "Courier New", monospace
```

### Type Scale
| Style | Size | Weight | Line Height | Letter Spacing |
|-------|------|--------|-------------|----------------|
| H1 | 24px | 600 | 1.3 | -0.02em |
| H2 | 20px | 600 | 1.35 | -0.01em |
| H3 | 18px | 600 | 1.4 | -0.01em |
| H4 | 16px | 600 | 1.4 | 0 |
| Body | 14px | 400 | 1.6 | 0 |
| Body Small | 13px | 400 | 1.5 | 0 |
| Caption | 12px | 400 | 1.5 | 0.01em |
| Label | 11px | 500 | 1.4 | 0.02em |

## Spacing System
Base unit: 4px

| Token | Value |
|-------|-------|
| xs | 4px |
| sm | 8px |
| md | 12px |
| base | 16px |
| lg | 20px |
| xl | 24px |
| 2xl | 32px |
| 3xl | 48px |

## Border Radius
| Token | Value |
|-------|-------|
| sm | 6px |
| md | 10px |
| lg | 14px |
| xl | 18px |
| full | 9999px |

## Component Styles

### Buttons
- Border radius: 8px (md)
- Padding: 8px 16px (sm base)
- Font size: 14px, weight 500
- Primary: Accent background, white text, no border
- Secondary/Ghost: Transparent bg, primary text, 1px border
- Hover: Slight scale (1.01), brightness shift, subtle shadow
- Transition: 150ms ease all

### Cards / Panels
- Border radius: 12-14px (lg)
- Background: Surface color
- Border: 1px solid Border color
- Shadow: none (flat design, depth via borders)
- Hover: Border color transitions to Border Hover

### Inputs / TextFields
- Border radius: 10px (md)
- Background: Surface color
- Border: 1px solid Border color
- Focus: 2px solid Accent at 30% opacity (ring effect)
- Placeholder: Tertiary Text color
- Transition: 150ms ease border-color, box-shadow

### Sidebar Navigation
- Width: 260px expanded, 64px collapsed
- Background: Slightly darker than main bg (e.g., `#0a0a0a` in dark mode)
- Selected item: Rounded pill (8px), Accent Light background, Accent text
- Hover: Surface Hover background, no pill
- Icon size: 20px
- Text: 14px, weight 500
- Transition: 150ms ease background-color, color

### Chat Bubbles
- User: Right-aligned, Accent background, white text, rounded-xl (14px) with sharp bottom-right corner
- Assistant: Left-aligned, Surface background, Primary Text, rounded-xl with sharp bottom-left corner
- Max width: 85%
- Padding: 14px 18px
- Shadow: none

### Scrollbar
- Width: 8px
- Track: transparent
- Thumb: `rgba(255,255,255,0.15)` in dark, `rgba(0,0,0,0.15)` in light
- Thumb hover: `rgba(255,255,255,0.25)` / `rgba(0,0,0,0.25)`
- Border radius: 4px

## Animation & Motion
- Default easing: `cubic-bezier(0.4, 0, 0.2, 1)`
- Fast: 150ms (colors, opacity)
- Normal: 200ms (transforms, layout)
- Slow: 300ms (page transitions, sidebar)
- Message entrance: fade-in 200ms + translateY(4px to 0)
- Sidebar collapse: width 200ms ease

## Dark Mode Variants
- All surfaces maintain consistent elevation via border luminance, not shadow
- Accent color remains identical across modes for brand consistency
- Text hierarchy preserved via opacity/luminance, not hue shifts
