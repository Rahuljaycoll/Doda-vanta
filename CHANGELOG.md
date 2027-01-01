# Changelog

All notable changes to **doda-vanta** are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [1.0.1] - 2027-01-02

### Changed
- Optimized Electron packaging (`compression: maximum`, `electronLanguages: ['en-US']`, removed duplicate `native/` inside `app.asar`, and unpacked `sharp`/`@img` cleanly).
- Moved frontend-only packages (`react`, `react-dom`, `framer-motion`, `lucide-react`) to `devDependencies` since Vite bundles them into `dist/`, saving ~44 MB from `app.asar`.

## [1.0.0] - 2027-01-02

### Added
- MacBook-style top-edge frameless command notch with SVG concave ears and 2-stage expand/collapse physics.
- Dedicated floating **iPhone 18** Wi-Fi Drop window with minimize-to-bubble, QR pairing, bidirectional WhatsApp-style chat, inline previews, live progress rings, unlimited file size, all-extension support, and disconnect detection.
- **Files** 20-tool conversion hub with uniform square cards and per-tool workspaces:
  - Office <-> PDF (`Word → PDF`, `PDF → Word`, `Excel → PDF`, `PDF → Excel`, `PPT → PDF`) via Microsoft Office COM with LibreOffice fallback.
  - PDF utilities (`PDF → PNG` via native WinRT, `Img → PDF`, `Merge`, `Split`, `Shrink`, `Rotate 90°`, `Reverse`, `Page #`, `Fit A4`, `2-in-1`, `Clean Meta`).
  - Image tools (`To WebP`, `To PNG`, `To JPG`, `Compress`).
- Centralized storage folder structure under `Documents\doda-vanta\{Images,Videos,PDF,Docs,Audio,Files}` and mirrored `Drop\` subfolders.
- **PC Rescue** live animated CPU, RAM, and GPU sparklines with color-coded load thresholds, protected process list, outside `X` close buttons, and floating bottom-center `Optimize` button.
- **Settings** with 3 focused cards: live square-ended `Opacity` slider (`30%–100%`), per-signal `Notifications` toggle switches, and `Start with Windows` / `Capture Format` controls.
- Smart Clipboard history (20 items, pin support, Hex/OTP/JSON/URL/QR helpers), offline WinRT Screen OCR with EN/HI explanations, and `ffmpeg` region GIF/MP4 capture.
- GitHub CI/CD workflows (`ci.yml`, `release.yml`), Dependabot, Issue/PR templates, and enterprise documentation.

### Fixed
- Upgraded Electron to `45.8.3` and added Win32 frame guard to eliminate the Windows 11 DWM white header regression.
- Fixed mobile Drop flicker and duplicate upload bubbles via keyed DOM reconciliation and `clientId` matching.
- Fixed DPI cumulative width inflation while dragging the floating Drop window.
- Fixed `Optimize` button shifting right on hover under Framer Motion transform.
- Fixed `AudioService` spawning overlapping PowerShell processes during slider drag (single-flight latest-wins queue).
- Fixed blank-page crash in `Fit A4` and `2-in-1` PDF tools.
- Fixed CSS GPU-accelerated music equalizer animation and active `Playing` session selection in `media-watcher.ps1`.
- Removed idle green dot next to the notch clock.

### Changed
- Renamed application branding and identifiers to `doda-vanta`.
- Switched primary accent palette to green (`#22C55E`) and removed all monospace fonts.
- Removed the standalone `Audio` tab from the notch header while preserving Home mic mute and backend polling.
