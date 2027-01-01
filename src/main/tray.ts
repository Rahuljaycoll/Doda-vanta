import fs from 'node:fs';
import path from 'node:path';
import { app, Menu, nativeImage, Tray } from 'electron';

export interface TrayCallbacks {
  onToggleVisibility: () => void;
  onToggleExpand: () => void;
  onStartOcr: () => void;
  onStartRecordGif: () => void;
  onToggleAutoStart: (enabled: boolean) => void;
  onQuit: () => void;
}

function loadTrayIcon(): Electron.NativeImage {
  const candidates = [
    path.resolve(__dirname, '../../assets/tray.png'),
    path.join(process.resourcesPath ?? '', 'assets', 'tray.png'),
    path.resolve(process.cwd(), 'assets/tray.png'),
  ];
  for (const p of candidates) {
    if (p && fs.existsSync(p)) {
      return nativeImage.createFromPath(p).resize({ width: 18, height: 18 });
    }
  }
  // Minimal inline matte fallback icon
  return nativeImage.createEmpty();
}

export class TrayManager {
  private tray: Tray | null = null;
  private callbacks: TrayCallbacks;

  constructor(callbacks: TrayCallbacks) {
    this.callbacks = callbacks;
  }

  public create(autoStartEnabled: boolean): void {
    if (this.tray) return;
    this.tray = new Tray(loadTrayIcon());
    this.tray.setToolTip('doda-vanta — Matte Command Capsule');
    this.tray.on('click', () => this.callbacks.onToggleExpand());
    this.updateMenu(autoStartEnabled);
  }

  public updateMenu(autoStartEnabled: boolean): void {
    if (!this.tray) return;
    const menu = Menu.buildFromTemplate([
      { label: 'doda-vanta', enabled: false },
      { type: 'separator' },
      { label: 'Expand / Collapse  (Alt+Space)', click: () => this.callbacks.onToggleExpand() },
      { label: 'Show / Hide Capsule', click: () => this.callbacks.onToggleVisibility() },
      { type: 'separator' },
      { label: 'Screen OCR Capture  (Ctrl+Shift+O)', click: () => this.callbacks.onStartOcr() },
      {
        label: 'Record Region GIF  (Ctrl+Shift+R)',
        click: () => this.callbacks.onStartRecordGif(),
      },
      { type: 'separator' },
      {
        label: 'Start With Windows',
        type: 'checkbox',
        checked: autoStartEnabled,
        click: (item) => {
          this.callbacks.onToggleAutoStart(item.checked);
        },
      },
      { type: 'separator' },
      { label: 'Quit doda-vanta', click: () => this.callbacks.onQuit() },
    ]);
    this.tray.setContextMenu(menu);
  }

  public destroy(): void {
    if (this.tray) {
      this.tray.destroy();
      this.tray = null;
    }
  }
}

export function setWindowsAutoStart(enabled: boolean): void {
  if (process.platform !== 'win32') return;
  try {
    app.setLoginItemSettings({
      openAtLogin: enabled,
      path: process.execPath,
    });
  } catch {
    // Non-fatal in portable/dev mode
  }
}
