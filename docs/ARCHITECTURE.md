# doda-vanta Architecture

## Design Principles
- **Strict Process Isolation:** `contextIsolation: true`, `nodeIntegration: false`, restrictive CSP on all HTML entry points, and Zod-validated IPC boundaries (`src/shared/schemas.ts`).
- **Frameless Z-Black Matte UI:** Borderless tonal elevation (`#050505` -> `#0F0F0F` -> `#171717`), `Segoe UI Variable Display` typography (`tabular-nums` for live metrics), and green (`#22C55E`) accent system.
- **Zero-Bloat Native Integration:** Uses Windows PowerShell 5.1 WinRT/COM scripts (`native/`) executed with `windowsHide: true`, overlap guards, and single-flight queues so no console flashes and rapid UI interactions never stall.
- **Predictable Storage Routing:** All exports and Drop transfers route through `src/main/services/storage-paths.ts` into `Documents\doda-vanta\{Images,Videos,PDF,Docs,Audio,Files}` (and matching `Drop\` subfolders).

## Window Topology

| Window | Entry Point | Purpose |
|---|---|---|
| Main Notch | `src/renderer/index.html` | Top-edge transparent frameless window (`640×480`) hosting the MacBook-style collapsible notch, SVG concave ears, smart mouse click-through, and 2-stage expand/collapse physics. |
| Capture Overlay | `src/renderer/overlay.html` | Full-screen multi-monitor region selection overlay for Screen OCR and GIF/MP4 recording. |
| iPhone 18 Drop | `src/renderer/drop.html` | Dedicated floating draggable device frame (`319×610`) with minimize-to-bubble (`72×72`) and DPI-safe `setBounds()` dragging. |

## Process & Service Architecture

```text
Renderer Processes (React 19 + Tailwind + Framer Motion)
  ├── window.vanta      (src/preload/index.ts)
  └── window.vantaDrop  (src/preload/drop.ts)
         │
         ▼
Main Process (Electron 45 + TypeScript strict)
  ├── WindowManager     (lifecycle, click-through, DPI-safe drop bounds)
  ├── WinFrameGuard     (native Win32 style guard preventing DWM chrome bleed)
  ├── IPC Router        (Zod schema validation on every channel)
  ├── StoragePaths      (category folder creation & routing)
  ├── Services
  │     ├── FileMagicService  ──► sharp + pdf-lib + native/office-convert.ps1 + native/pdf-to-images.ps1
  │     ├── WifiDropService   ──► Node http LAN server + crypto token + QRCode + streaming uploads/downloads
  │     ├── MediaService      ──► native/media-watcher.ps1   (WinRT SMTC, prioritizes active Playing session)
  │     ├── PrivacyService    ──► native/privacy-watcher.ps1 (Windows ConsentStore)
  │     ├── AudioService      ──► native/audio-control.ps1   (CoreAudio COM + single-flight latest-wins queue)
  │     ├── RescueService     ──► native/system-rescue.ps1   (CPU / RAM / GPU metrics + EmptyWorkingSet)
  │     ├── OcrService        ──► native/win-ocr.ps1         (WinRT Windows.Media.Ocr)
  │     ├── ClipboardService  ──► async Electron 45 clipboard + CF_HDROP file copy
  │     └── RecorderService   ──► optional ffmpeg gdigrab + CF_HDROP copy
  └── TrayManager + Global Shortcuts
```

## Key Technical Notes
- **Electron 45 & DWM Transparency:** Upgrading from Electron 35 resolved the Windows 11 DWM ghost white title-bar regression. `win-frame-guard.ts` provides a defense-in-depth Win32 frame check via `-EncodedCommand`.
- **125% DPI Drag Stability:** `WindowManager.setDropPosition()` uses fixed-dimension `setBounds({ x, y, width, height }, false)` with locked min/max bounds to avoid cumulative `+1px` inflation caused by `setPosition()` at fractional Windows scaling.
- **PDF & Office Engines:**
  - `pdf-lib` handles merge, split, compress, rotate, reverse, page numbers, Fit A4, 2-in-1, and metadata stripping (with safe handling for blank pages lacking `Contents` streams).
  - `native/office-convert.ps1` leverages local Microsoft Office COM automation (with LibreOffice headless fallback).
  - `native/pdf-to-images.ps1` renders pages via WinRT `Windows.Data.Pdf.PdfDocument.LoadFromStreamAsync` using direct `.NET` streams (no `StorageFile` broker dependency).
- **Audio Throttling & Coalescing:** `AudioService` keeps a single-flight latest-wins queue so rapid slider drags never spawn overlapping PowerShell processes or cause UI hangs.
- **Mobile Drop DOM Reconciliation:** The embedded mobile web client uses keyed `rowMap` updates and `clientId` matching to eliminate full-feed re-renders and duplicate bubbles during large uploads.

## Security Controls
- **IPC Boundary:** Every IPC handler parses input through Zod schemas (`src/shared/schemas.ts`) before executing side effects.
- **External URLs:** Only `http://` and `https://` URLs are allowed in `shell:open-url`.
- **LAN Drop Server:** Requires a random 128-bit hex session token, auto-expires after configured TTL, sanitizes filenames against traversal/control chars, and verifies resolved target paths stay within the Drop upload root.
- **Process Protection:** `PROTECTED_PROCESSES` (`src/shared/constants.ts`) blocks termination of critical Windows system processes and `doda-vanta` itself.
