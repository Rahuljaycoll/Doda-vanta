import path from 'node:path';
import { BrowserWindow, screen } from 'electron';
import {
  DROP_BUBBLE_SIZE,
  DROP_PHONE_HEIGHT,
  DROP_PHONE_WIDTH,
  WINDOW_HEIGHT,
  WINDOW_TOP_MARGIN,
  WINDOW_WIDTH,
} from '../shared/constants';
import type { OverlayLaunchPayload } from '../shared/types';
import { attachFramelessGuard, enforceFramelessHwnd } from './win-frame-guard';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export class WindowManager {
  private mainWindow: BrowserWindow | null = null;
  private overlayWindow: BrowserWindow | null = null;
  private dropWindow: BrowserWindow | null = null;
  private dropMinimized = false;
  private isHidden = false;
  private activeOverlayMode: OverlayLaunchPayload['mode'] | null = null;

  public createMainWindow(): BrowserWindow {
    const primary = screen.getPrimaryDisplay();
    const { x, y, width } = primary.workArea;
    const winX = Math.round(x + (width - WINDOW_WIDTH) / 2);
    const winY = Math.round(y + WINDOW_TOP_MARGIN);

    const win = new BrowserWindow({
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT,
      x: winX,
      y: winY,
      frame: false,
      transparent: true,
      thickFrame: false,
      roundedCorners: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      hasShadow: false,
      show: false,
      backgroundColor: '#00000000',
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        spellcheck: false,
      },
    });

    win.removeMenu();
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setIgnoreMouseEvents(true, { forward: true });
    attachFramelessGuard(win);

    const distHtml = path.resolve(__dirname, '../../dist/index.html');
    void win.loadFile(distHtml);

    win.once('ready-to-show', () => {
      win.showInactive();
      enforceFramelessHwnd(win);
      this.isHidden = false;
    });

    win.on('closed', () => {
      this.mainWindow = null;
    });

    this.mainWindow = win;
    return win;
  }

  public getMainWindow(): BrowserWindow | null {
    return this.mainWindow;
  }

  public reposition(): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return;
    const primary = screen.getPrimaryDisplay();
    const { x, y, width } = primary.workArea;
    this.mainWindow.setBounds({
      x: Math.round(x + (width - WINDOW_WIDTH) / 2),
      y: Math.round(y + WINDOW_TOP_MARGIN),
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT,
    });
  }

  public setIgnoreMouseEvents(ignore: boolean): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return;
    if (ignore) {
      this.mainWindow.setIgnoreMouseEvents(true, { forward: true });
    } else {
      this.mainWindow.setIgnoreMouseEvents(false);
    }
  }

  public toggleVisibility(): boolean {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return false;
    if (this.isHidden) {
      this.mainWindow.showInactive();
      this.isHidden = false;
    } else {
      this.mainWindow.hide();
      this.isHidden = true;
    }
    return !this.isHidden;
  }

  public send<T>(channel: string, payload: T): void {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send(channel, payload);
    }
    if (channel === 'wifi:update' && this.dropWindow && !this.dropWindow.isDestroyed()) {
      this.dropWindow.webContents.send(channel, payload);
    }
  }

  public openDropWindow(): void {
    if (this.dropWindow && !this.dropWindow.isDestroyed()) {
      if (this.dropMinimized) {
        this.setDropMinimized(false);
      }
      this.dropWindow.show();
      this.dropWindow.focus();
      return;
    }

    this.dropMinimized = false;
    const primary = screen.getPrimaryDisplay();
    const { x, y, width, height } = primary.workArea;
    const winX = Math.round(x + width - DROP_PHONE_WIDTH - 48);
    const winY = Math.round(y + Math.max(24, (height - DROP_PHONE_HEIGHT) / 2));

    const win = new BrowserWindow({
      width: DROP_PHONE_WIDTH,
      height: DROP_PHONE_HEIGHT,
      minWidth: DROP_PHONE_WIDTH,
      maxWidth: DROP_PHONE_WIDTH,
      minHeight: DROP_PHONE_HEIGHT,
      maxHeight: DROP_PHONE_HEIGHT,
      x: winX,
      y: winY,
      frame: false,
      transparent: true,
      thickFrame: false,
      roundedCorners: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      hasShadow: false,
      show: false,
      backgroundColor: '#00000000',
      webPreferences: {
        preload: path.join(__dirname, '../preload/drop.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        spellcheck: false,
      },
    });

    win.removeMenu();
    win.setAlwaysOnTop(true, 'screen-saver');
    attachFramelessGuard(win);

    const dropHtml = path.resolve(__dirname, '../../dist/drop.html');
    void win.loadFile(dropHtml);

    win.once('ready-to-show', () => {
      win.show();
      enforceFramelessHwnd(win);
    });

    win.on('closed', () => {
      this.dropWindow = null;
      this.dropMinimized = false;
    });

    this.dropWindow = win;
  }

  public closeDropWindow(): void {
    if (this.dropWindow && !this.dropWindow.isDestroyed()) {
      this.dropWindow.close();
    }
    this.dropWindow = null;
    this.dropMinimized = false;
  }

  public setDropMinimized(minimized: boolean): boolean {
    if (!this.dropWindow || this.dropWindow.isDestroyed()) return false;
    if (this.dropMinimized === minimized) return minimized;

    const bounds = this.dropWindow.getBounds();
    const wa = screen.getDisplayMatching(bounds).workArea;

    const targetW = minimized ? DROP_BUBBLE_SIZE : DROP_PHONE_WIDTH;
    const targetH = minimized ? DROP_BUBBLE_SIZE : DROP_PHONE_HEIGHT;

    const rawX = minimized
      ? bounds.x + bounds.width - DROP_BUBBLE_SIZE
      : bounds.x - (DROP_PHONE_WIDTH - DROP_BUBBLE_SIZE);
    const rawY = minimized ? bounds.y + 12 : bounds.y - 12;

    const nextX = Math.round(clamp(rawX, wa.x, Math.max(wa.x, wa.x + wa.width - targetW)));
    const nextY = Math.round(clamp(rawY, wa.y, Math.max(wa.y, wa.y + wa.height - targetH)));

    this.dropWindow.setResizable(true);
    this.dropWindow.setMinimumSize(targetW, targetH);
    this.dropWindow.setMaximumSize(targetW, targetH);
    this.dropWindow.setBounds({ x: nextX, y: nextY, width: targetW, height: targetH });
    this.dropWindow.setResizable(false);
    enforceFramelessHwnd(this.dropWindow);

    this.dropMinimized = minimized;
    this.dropWindow.webContents.send('drop:minimized', minimized);
    return minimized;
  }

  public getDropPosition(): [number, number] {
    if (!this.dropWindow || this.dropWindow.isDestroyed()) return [0, 0];
    const [x, y] = this.dropWindow.getPosition();
    return [x, y];
  }

  public setDropPosition(x: number, y: number): void {
    if (!this.dropWindow || this.dropWindow.isDestroyed()) return;
    const width = this.dropMinimized ? DROP_BUBBLE_SIZE : DROP_PHONE_WIDTH;
    const height = this.dropMinimized ? DROP_BUBBLE_SIZE : DROP_PHONE_HEIGHT;
    this.dropWindow.setBounds(
      {
        x: Math.round(x),
        y: Math.round(y),
        width,
        height,
      },
      false,
    );
  }

  public getActiveOverlayMode(): OverlayLaunchPayload['mode'] | null {
    return this.activeOverlayMode;
  }

  public openCaptureOverlay(mode: OverlayLaunchPayload['mode']): void {
    this.closeCaptureOverlay();
    this.activeOverlayMode = mode;

    // Temporarily hide capsule so it does not obstruct screen selection
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.hide();
    }

    const display = screen.getPrimaryDisplay();
    const { x, y, width, height } = display.bounds;

    const overlay = new BrowserWindow({
      x,
      y,
      width,
      height,
      frame: false,
      transparent: true,
      thickFrame: false,
      roundedCorners: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      fullscreenable: false,
      hasShadow: false,
      backgroundColor: '#00000000',
      webPreferences: {
        preload: path.join(__dirname, '../preload/overlay.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });

    overlay.removeMenu();
    overlay.setAlwaysOnTop(true, 'screen-saver');
    attachFramelessGuard(overlay);
    const overlayHtml = path.resolve(__dirname, '../../dist/overlay.html');
    void overlay.loadFile(overlayHtml);

    overlay.webContents.once('did-finish-load', () => {
      const label =
        mode === 'ocr'
          ? 'Drag to extract text (OCR)'
          : mode === 'record-gif'
            ? 'Drag region to record GIF'
            : 'Drag region to record MP4';
      overlay.webContents.send('overlay:init', {
        mode,
        label,
        displayBounds: display.bounds,
        scaleFactor: display.scaleFactor,
      });
      overlay.focus();
    });

    overlay.on('closed', () => {
      this.overlayWindow = null;
      if (this.mainWindow && !this.mainWindow.isDestroyed() && !this.isHidden) {
        this.mainWindow.showInactive();
      }
    });

    this.overlayWindow = overlay;
  }

  public closeCaptureOverlay(): void {
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.close();
    }
    this.overlayWindow = null;
    if (this.mainWindow && !this.mainWindow.isDestroyed() && !this.isHidden) {
      this.mainWindow.showInactive();
    }
  }

  public clearOverlayMode(): void {
    this.activeOverlayMode = null;
  }
}
