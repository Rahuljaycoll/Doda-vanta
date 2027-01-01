import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import QRCode from 'qrcode';
import {
  ClipboardIdSchema,
  CopyTextSchema,
  DropMinimizeSchema,
  DropPositionSchema,
  FileMagicRequestSchema,
  GenerateQrSchema,
  KillProcessSchema,
  MediaControlSchema,
  MouseIgnoreSchema,
  OpenPathSchema,
  OpenUrlSchema,
  PickFilesSchema,
  RegionRectSchema,
  RevealPathSchema,
  SetAppMuteSchema,
  SetAppVolumeSchema,
  SetVolumeSchema,
  StartCaptureSchema,
  TranslateSchema,
  UpdateSettingsSchema,
  WifiDropStartSchema,
  WifiSendFilesSchema,
  WifiSendTextSchema,
} from '../shared/schemas';
import type { AppSettings, VantaSnapshot } from '../shared/types';
import { AudioService } from './services/audio-service';
import { ClipboardService } from './services/clipboard-service';
import { getFilePreview, runFileMagic } from './services/file-magic-service';
import { MediaService } from './services/media-service';
import { captureRegionAndOcr, translateText } from './services/ocr-service';
import { PrivacyService } from './services/privacy-service';
import { RecorderService } from './services/recorder-service';
import { RescueService } from './services/rescue-service';
import { detectTools } from './services/tools-service';
import { WifiDropService } from './services/wifi-drop-service';
import { setWindowsAutoStart, TrayManager } from './tray';
import { WindowManager } from './window-manager';

export interface ServiceBundle {
  windowManager: WindowManager;
  trayManager: TrayManager;
  mediaService: MediaService;
  privacyService: PrivacyService;
  audioService: AudioService;
  rescueService: RescueService;
  clipboardService: ClipboardService;
  wifiDropService: WifiDropService;
  recorderService: RecorderService;
  getSettings: () => AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => AppSettings;
}

export function registerIpcHandlers(bundle: ServiceBundle): void {
  const {
    windowManager,
    trayManager,
    mediaService,
    privacyService,
    audioService,
    rescueService,
    clipboardService,
    wifiDropService,
    recorderService,
    getSettings,
    updateSettings,
  } = bundle;

  ipcMain.handle('vanta:snapshot', async (): Promise<VantaSnapshot> => {
    const tools = await detectTools();
    return {
      media: mediaService.getCurrent(),
      privacy: privacyService.getCurrent(),
      audio: audioService.getCurrent(),
      rescue: rescueService.getCurrent(),
      clipboard: clipboardService.getEntries(),
      wifiDrop: wifiDropService.getState(),
      recorder: recorderService.getState(),
      tools,
      settings: getSettings(),
    };
  });

  ipcMain.on('vanta:mouse-ignore', (_event, payload: unknown) => {
    const parsed = MouseIgnoreSchema.safeParse(payload);
    if (!parsed.success) return;
    windowManager.setIgnoreMouseEvents(parsed.data.ignore);
  });

  ipcMain.handle('media:control', async (_event, action: unknown) => {
    const parsed = MediaControlSchema.safeParse(action);
    if (!parsed.success) return mediaService.getCurrent();
    return mediaService.control(parsed.data);
  });

  ipcMain.handle('audio:refresh', async () => audioService.refresh());

  ipcMain.handle('audio:set-master', async (_event, payload: unknown) => {
    const parsed = SetVolumeSchema.safeParse(payload);
    if (!parsed.success) return audioService.getCurrent();
    return audioService.setMasterVolume(parsed.data.volume);
  });

  ipcMain.handle('audio:toggle-master-mute', async () => audioService.toggleMasterMute());
  ipcMain.handle('audio:toggle-mic-mute', async () => audioService.toggleMicMute());

  ipcMain.handle('audio:set-app-volume', async (_event, payload: unknown) => {
    const parsed = SetAppVolumeSchema.safeParse(payload);
    if (!parsed.success) return audioService.getCurrent();
    return audioService.setAppVolume(parsed.data.pid, parsed.data.volume);
  });

  ipcMain.handle('audio:set-app-mute', async (_event, payload: unknown) => {
    const parsed = SetAppMuteSchema.safeParse(payload);
    if (!parsed.success) return audioService.getCurrent();
    return audioService.setAppMute(parsed.data.pid, parsed.data.muted);
  });

  ipcMain.handle('rescue:refresh', async () => rescueService.refresh());

  ipcMain.handle('rescue:kill', async (_event, payload: unknown) => {
    const parsed = KillProcessSchema.safeParse(payload);
    if (!parsed.success) return { ok: false, message: 'Invalid PID' };
    return rescueService.killProcess(parsed.data.pid);
  });

  ipcMain.handle('rescue:trim', async () => rescueService.trimMemory());

  ipcMain.handle('clipboard:copy', async (_event, payload: unknown) => {
    const parsed = CopyTextSchema.safeParse(payload);
    if (!parsed.success) return false;
    clipboardService.copyText(parsed.data.text);
    return true;
  });

  ipcMain.handle('clipboard:pin', async (_event, payload: unknown) => {
    const parsed = ClipboardIdSchema.safeParse(payload);
    if (!parsed.success) return clipboardService.getEntries();
    return clipboardService.togglePin(parsed.data.id);
  });

  ipcMain.handle('clipboard:remove', async (_event, payload: unknown) => {
    const parsed = ClipboardIdSchema.safeParse(payload);
    if (!parsed.success) return clipboardService.getEntries();
    return clipboardService.remove(parsed.data.id);
  });

  ipcMain.handle('clipboard:clear', async () => clipboardService.clearUnpinned());

  ipcMain.handle('shell:open-url', async (_event, payload: unknown) => {
    const parsed = OpenUrlSchema.safeParse(payload);
    if (!parsed.success) return false;
    await shell.openExternal(parsed.data.url);
    return true;
  });

  ipcMain.handle('shell:reveal', async (_event, payload: unknown) => {
    const parsed = RevealPathSchema.safeParse(payload);
    if (!parsed.success) return false;
    shell.showItemInFolder(parsed.data.path);
    return true;
  });

  ipcMain.handle('shell:open-path', async (_event, payload: unknown) => {
    const parsed = OpenPathSchema.safeParse(payload);
    if (!parsed.success) return false;
    const errMsg = await shell.openPath(parsed.data.path);
    return errMsg === '';
  });

  ipcMain.handle('qr:generate', async (_event, payload: unknown) => {
    const parsed = GenerateQrSchema.safeParse(payload);
    if (!parsed.success) return null;
    return QRCode.toDataURL(parsed.data.text, {
      margin: 2,
      width: 220,
      color: { dark: '#FFFFFF', light: '#0F0F0F' },
    });
  });

  ipcMain.handle('files:pick', async (event, payload: unknown) => {
    const parsed = PickFilesSchema.safeParse(payload);
    const filters = parsed.success ? parsed.data?.filters : undefined;
    const multiple = parsed.success ? (parsed.data?.multiple ?? true) : true;
    const senderWin = BrowserWindow.fromWebContents(event.sender);
    const parent =
      senderWin && !senderWin.isDestroyed() ? senderWin : windowManager.getMainWindow();
    const options: Electron.OpenDialogOptions = {
      properties: multiple ? ['openFile', 'multiSelections'] : ['openFile'],
      ...(filters && filters.length > 0 ? { filters } : {}),
    };
    const result = parent
      ? await dialog.showOpenDialog(parent, options)
      : await dialog.showOpenDialog(options);
    return result.canceled ? [] : result.filePaths;
  });

  ipcMain.handle('files:magic', async (_event, payload: unknown) => {
    const parsed = FileMagicRequestSchema.safeParse(payload);
    if (!parsed.success) return { ok: false, message: 'Invalid file request.' };
    return runFileMagic(parsed.data.paths, parsed.data.action);
  });

  ipcMain.handle('files:preview', async (_event, payload: unknown) => {
    const parsed = RevealPathSchema.safeParse(payload);
    if (!parsed.success) return null;
    return getFilePreview(parsed.data.path);
  });

  ipcMain.handle('wifi:start', async (_event, payload: unknown) => {
    const parsed = WifiDropStartSchema.safeParse(payload);
    if (!parsed.success) return wifiDropService.getState();
    return wifiDropService.start(
      parsed.data.mode ?? 'duplex',
      parsed.data.paths ?? [],
      parsed.data.ttlMinutes,
    );
  });

  ipcMain.handle('wifi:send-files', async (_event, payload: unknown) => {
    const parsed = WifiSendFilesSchema.safeParse(payload);
    if (!parsed.success) return wifiDropService.getState();
    return wifiDropService.sendFiles(parsed.data.paths);
  });

  ipcMain.handle('wifi:send-text', async (_event, payload: unknown) => {
    const parsed = WifiSendTextSchema.safeParse(payload);
    if (!parsed.success) return wifiDropService.getState();
    return wifiDropService.sendText(parsed.data.text);
  });

  ipcMain.handle('wifi:stop', async () => {
    const next = wifiDropService.stop();
    windowManager.closeDropWindow();
    return next;
  });

  ipcMain.handle('drop:open-window', async () => {
    windowManager.openDropWindow();
    return true;
  });

  ipcMain.handle('drop:get-state', async () => wifiDropService.getState());

  ipcMain.handle('drop:minimize', async (_event, payload: unknown) => {
    const parsed = DropMinimizeSchema.safeParse(payload);
    if (!parsed.success) return false;
    return windowManager.setDropMinimized(parsed.data.minimized);
  });

  ipcMain.handle('drop:get-position', async () => windowManager.getDropPosition());

  ipcMain.on('drop:set-position', (_event, payload: unknown) => {
    const parsed = DropPositionSchema.safeParse(payload);
    if (!parsed.success) return;
    windowManager.setDropPosition(parsed.data.x, parsed.data.y);
  });

  ipcMain.handle('drop:close', async () => {
    wifiDropService.stop();
    windowManager.closeDropWindow();
  });

  ipcMain.handle('capture:launch', async (_event, payload: unknown) => {
    const parsed = StartCaptureSchema.safeParse(payload);
    if (!parsed.success) return false;
    windowManager.openCaptureOverlay(parsed.data.mode);
    return true;
  });

  ipcMain.handle('capture:stop-record', async () => recorderService.stop());

  ipcMain.handle('capture:translate', async (_event, payload: unknown) => {
    const parsed = TranslateSchema.safeParse(payload);
    if (!parsed.success) return { ok: false, text: '', message: 'Invalid text.' };
    return translateText(parsed.data.text, parsed.data.targetLang);
  });

  ipcMain.handle('tools:refresh', async () => detectTools());

  ipcMain.handle('settings:update', async (_event, payload: unknown) => {
    const parsed = UpdateSettingsSchema.safeParse(payload);
    if (!parsed.success) return getSettings();
    const current = getSettings();
    const patch: Partial<AppSettings> = {
      ...parsed.data,
      islandAlerts: parsed.data.islandAlerts
        ? { ...current.islandAlerts, ...parsed.data.islandAlerts }
        : current.islandAlerts,
    };
    const next = updateSettings(patch);
    if (typeof parsed.data.autoStart === 'boolean') {
      setWindowsAutoStart(parsed.data.autoStart);
      trayManager.updateMenu(next.autoStart);
    }
    return next;
  });

  ipcMain.on('app:quit', () => {
    app.quit();
  });

  // Overlay window IPC
  ipcMain.on('overlay:cancel', () => {
    windowManager.clearOverlayMode();
    windowManager.closeCaptureOverlay();
  });

  ipcMain.on('overlay:selected', async (_event, rawRect: unknown) => {
    const mode = windowManager.getActiveOverlayMode();
    windowManager.clearOverlayMode();
    windowManager.closeCaptureOverlay();

    const parsed = RegionRectSchema.safeParse(rawRect);
    if (!parsed.success || !mode) return;

    if (mode === 'ocr') {
      windowManager.send('ocr:processing', true);
      windowManager.send('capsule:navigate', 'capture');
      const result = await captureRegionAndOcr(parsed.data);
      if (result.ok && result.text) {
        clipboardService.copyText(result.text);
      }
      windowManager.send('ocr:result', result);
      windowManager.send('ocr:processing', false);
      return;
    }

    const fmt = mode === 'record-gif' ? 'gif' : 'mp4';
    await recorderService.start(parsed.data, fmt);
  });
}
