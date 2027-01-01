# doda-vanta

**Matte Z-Black Floating Windows Command Notch.**  
Zero borders. Crisp white & green (`#22C55E`) UI. Two-stage MacBook-style top notch physics. Built with Electron 45, React 19, TypeScript (strict), Tailwind CSS, Framer Motion, and native Windows WinRT/COM automation.

---

## Screenshots

<p align="center">
  <img src="docs/screenshots/01-notch-idle.png" alt="doda-vanta collapsed top notch with live music equalizer" width="320" />
</p>

| Home | Files (20-Tool Square Grid) |
| :---: | :---: |
| ![Home tab with live media player and focus timer](docs/screenshots/02-home-tab.png) | ![Files tab uniform square tool grid](docs/screenshots/03-files-grid.png) |

| Tool Workspace (`Word → PDF`) | PC Rescue (Live CPU / RAM / GPU) |
| :---: | :---: |
| ![Active file conversion workspace](docs/screenshots/04-files-workspace.png) | ![PC tab with live sparklines and Optimize button](docs/screenshots/05-pc-rescue.png) |

| Settings (Opacity & Notifications) | Floating iPhone 18 Drop Mockup |
| :---: | :---: |
| ![Settings popover with opacity slider and notification toggles](docs/screenshots/06-settings.png) | <img src="docs/screenshots/07-drop-iphone.png" alt="Floating iPhone 18 Wi-Fi Drop mockup" height="320" /> |

---

## Core Tabs & Capabilities

| Tab | What it does |
|---|---|
| **Home** | Live Windows Media player (album art, controls, CSS GPU-accelerated equalizer), Focus Timer with chime, Battery charging indicator, Global Mic mute, Screen OCR & GIF/MP4 quick triggers. |
| **Files** | 20-tool live conversion hub with uniform square cards and dedicated workspaces: **Office ↔ PDF** (`Word → PDF`, `PDF → Word`, `Excel → PDF`, `PDF → Excel`, `PPT → PDF`), **PDF suite** (`PDF → PNG`, `Img → PDF`, `Merge`, `Split`, `Shrink`, `Rotate 90°`, `Reverse`, `Page #`, `Fit A4`, `2-in-1`, `Clean Meta`), and **Images** (`To WebP`, `To PNG`, `To JPG`, `Compress`). |
| **Drop** | WhatsApp-style bidirectional Phone ↔ PC transfer inside a dedicated draggable **iPhone 18** floating mockup window (with minimize-to-bubble, QR connect, unlimited file size, all extensions, inline previews, live progress rings, and disconnect detection). |
| **Clip** | Smart clipboard history (last 20 items, pin support) with context actions: Hex swatches (RGB/HSL), 1-click OTP copy, JSON prettify/minify, tracking-free URL cleaner, and QR generator. |
| **PC** | Real-time animated **CPU / RAM / GPU** sparkline graphs (color-coded green / yellow / red by load), top 10 running processes with protected system blocklist, safe app close (`X`), and floating bottom-center **Optimize** RAM trim button. |
| **Snap** | Offline WinRT Screen OCR with English + Hinglish error explanations and optional EN ↔ HI translation, plus DPI-accurate `ffmpeg` region recording to GIF/MP4 (`Ctrl+V` ready). |

### Settings Popover
Three focused cards:
- **Opacity:** Thin square-ended live island background opacity slider (`30%–100%`) with subtle green thumb ring.
- **Notifications:** Per-signal toggle switches for collapsed notch indicators (`Media`, `Mic / Cam`, `PC Alerts`, `Battery`, `Timer`, `Recording`).
- **System:** `Start with Windows` toggle and default `Capture Format` (`GIF` / `MP4`).

---

## Organized Output Folders

On startup, `doda-vanta` initializes dedicated folders so exports and incoming transfers stay neatly sorted:

```text
Documents\doda-vanta\
├── Images\     # Converted images, PDF → PNG pages, GIF captures
├── Videos\     # MP4 captures, compressed videos
├── PDF\        # All PDF tool outputs & splits
├── Docs\       # PDF → Word (.docx) and PDF → Excel (.xlsx)
├── Audio\      # Reserved for audio files
├── Files\      # Other file extensions
└── Drop\
    ├── Images\
    ├── Videos\
    ├── PDF\
    ├── Docs\
    ├── Audio\
    └── Files\
```

---

## Architecture Overview

```mermaid
flowchart LR
  R["Renderer Windows\n(Notch, Overlay, iPhone Drop)"] -->|"window.vanta / window.vantaDrop\n(contextBridge)"| IPC["Main Process IPC\n(Zod validation)"]
  IPC --> S["Services\n(FileMagic, WifiDrop, Rescue, Media, Audio, OCR, Recorder)"]
  S --> N["Native Windows Engines\n(PowerShell 5.1 / WinRT / Office COM)"]
  S --> L["Node Engines\n(sharp, pdf-lib, http, crypto, qrcode)"]
```

For full technical details, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Quick Start

Double-click **`start.bat`** or run from terminal:

```bash
npm install
npm run build
npm start
```

### Global Shortcuts

| Shortcut | Action |
|---|---|
| `Alt + Space` | Expand / collapse the notch |
| `Ctrl + Shift + O` | Launch Screen OCR capture overlay |
| `Ctrl + Shift + R` | Start / stop region GIF or MP4 recording |
| `Ctrl + Shift + V` | Jump to Smart Clipboard tab |

---

## Scripts & Quality Gates

```bash
npm run build          # Generate icons, compile main/preload, bundle renderer
npm run typecheck      # Strict tsc check (renderer + main)
npm run lint           # ESLint (src + tests)
npm run format:check   # Prettier verification
npm run format         # Auto-format source and test files
npm test               # Vitest unit tests
npm run test:e2e       # Playwright Electron smoke test
npm run dist:win       # Package Windows NSIS installer + portable exe
```

---

## Optional External Dependencies

- **Microsoft Office (Word / Excel / PowerPoint)** or **LibreOffice** — required only for `Word ↔ PDF`, `Excel ↔ PDF`, and `PPT → PDF` conversions.
- **ffmpeg** — required only for region GIF/MP4 recording and video compression:
  ```powershell
  winget install Gyan.FFmpeg
  ```

---

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Contributing](CONTRIBUTING.md)
- [Security Policy](SECURITY.md)
- [Changelog](CHANGELOG.md)

## License

[MIT](LICENSE)
