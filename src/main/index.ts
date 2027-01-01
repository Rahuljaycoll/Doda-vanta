import fs from 'node:fs';
import path from 'node:path';
import { app, globalShortcut, screen } from 'electron';
import type { AppSettings } from '../shared/types';
import { registerIpcHandlers } from './ipc-handlers';
import { AudioService } from './services/audio-service';
import { ClipboardService } from './services/clipboard-service';
import { MediaService } from './services/media-service';
import { PrivacyService } from './services/privacy-service';
import { RecorderService } from './services/recorder-service';
import { RescueService } from './services/rescue-service';
import { ensureAppFolders } from './services/storage-paths';
import { WifiDropService } from './services/wifi-drop-service';
import { setWindowsAutoStart, TrayManager } from './tray';
import { disposeFramelessGuard } from './win-frame-guard';
import { WindowManager } from './window-manager';

const DEFAULT_ISLAND_ALERTS = {
  media: true,
  privacy: true,
  alerts: true,
  battery: true,
  timer: true,
  recorder: true,
};

const DEFAULT_SETTINGS: AppSettings = {
  autoStart: false,
  pinnedExpanded: false,
  translateEnabled: true,
  recordFormat: 'gif',
  islandOpacity: 100,
  islandAlerts: { ...DEFAULT_ISLAND_ALERTS },
};

function getSettingsPath(): string {
  return path.join(app.getPath('userData'), 'vanta-settings.json');
}

function loadSettings(): AppSettings {
  try {
    const file = getSettingsPath();
    if (!fs.existsSync(file)) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      islandAlerts: {
        ...DEFAULT_ISLAND_ALERTS,
        ...(parsed.islandAlerts ?? {}),
      },
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings: AppSettings): void {
  try {
    fs.writeFileSync(getSettingsPath(), JSON.stringify(settings, null, 2), 'utf8');
  } catch {
    // Non-fatal
  }
}

// Single-instance lock so double-clicking start.bat twice won't spawn duplicates
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  const windowManager = new WindowManager();
  let settings: AppSettings = { ...DEFAULT_SETTINGS };

  const mediaService = new MediaService((info) => windowManager.send('media:update', info));
  const privacyService = new PrivacyService((status) =>
    windowManager.send('privacy:update', status),
  );
  const audioService = new AudioService((state) => windowManager.send('audio:update', state));
  const rescueService = new RescueService((snapshot) =>
    windowManager.send('rescue:update', snapshot),
  );
  const clipboardService = new ClipboardService((entries) =>
    windowManager.send('clipboard:update', entries),
  );
  const wifiDropService = new WifiDropService((state) => {
    windowManager.send('wifi:update', state);
    if (!state.active) {
      windowManager.closeDropWindow();
    }
  });
  const recorderService = new RecorderService(
    (state) => windowManager.send('recorder:update', state),
    clipboardService,
  );

  const trayManager = new TrayManager({
    onToggleVisibility: () => {
      windowManager.toggleVisibility();
    },
    onToggleExpand: () => {
      windowManager.send('capsule:toggle-expand', null);
    },
    onStartOcr: () => {
      windowManager.openCaptureOverlay('ocr');
    },
    onStartRecordGif: () => {
      windowManager.openCaptureOverlay('record-gif');
    },
    onToggleAutoStart: (enabled) => {
      settings = { ...settings, autoStart: enabled };
      saveSettings(settings);
      setWindowsAutoStart(enabled);
      trayManager.updateMenu(enabled);
      windowManager.send('settings:update', settings);
    },
    onQuit: () => app.quit(),
  });

  app.on('second-instance', () => {
    windowManager.send('capsule:toggle-expand', null);
  });

  app.whenReady().then(() => {
    ensureAppFolders();
    settings = loadSettings();
    windowManager.createMainWindow();
    trayManager.create(settings.autoStart);

    registerIpcHandlers({
      windowManager,
      trayManager,
      mediaService,
      privacyService,
      audioService,
      rescueService,
      clipboardService,
      wifiDropService,
      recorderService,
      getSettings: () => settings,
      updateSettings: (partial) => {
        settings = {
          ...settings,
          ...partial,
          islandAlerts: {
            ...DEFAULT_ISLAND_ALERTS,
            ...settings.islandAlerts,
            ...(partial.islandAlerts ?? {}),
          },
        };
        saveSettings(settings);
        windowManager.send('settings:update', settings);
        return settings;
      },
    });

    clipboardService.start();
    mediaService.start();
    privacyService.start();
    audioService.start();
    rescueService.start();

    // Global productivity shortcuts
    try {
      globalShortcut.register('Alt+Space', () => {
        windowManager.send('capsule:toggle-expand', null);
      });
      globalShortcut.register('CommandOrControl+Shift+O', () => {
        windowManager.openCaptureOverlay('ocr');
      });
      globalShortcut.register('CommandOrControl+Shift+R', () => {
        if (recorderService.getState().recording) {
          recorderService.stop();
        } else {
          windowManager.openCaptureOverlay(
            settings.recordFormat === 'mp4' ? 'record-mp4' : 'record-gif',
          );
        }
      });
      globalShortcut.register('CommandOrControl+Shift+V', () => {
        windowManager.send('capsule:navigate', 'clip');
      });
    } catch {
      // Ignore hotkey conflict if already bound by another app
    }

    screen.on('display-metrics-changed', () => windowManager.reposition());
    screen.on('display-added', () => windowManager.reposition());
    screen.on('display-removed', () => windowManager.reposition());
  });

  app.on('before-quit', () => {
    globalShortcut.unregisterAll();
    disposeFramelessGuard();
    clipboardService.stop();
    mediaService.stop();
    privacyService.stop();
    audioService.stop();
    rescueService.stop();
    wifiDropService.stop(false);
    windowManager.closeDropWindow();
    recorderService.stop();
    trayManager.destroy();
  });

  app.on('window-all-closed', () => {
    // Keep alive in tray on Windows
  });
}
