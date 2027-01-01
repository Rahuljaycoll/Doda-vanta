import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type {
  AppSettings,
  AudioState,
  CapsuleTab,
  ClipboardEntry,
  FileActionType,
  FileMagicResult,
  FilePickFilter,
  MediaInfo,
  OcrResult,
  PrivacyStatus,
  RecorderState,
  RescueActionResult,
  RescueSnapshot,
  ToolAvailability,
  TranslateResult,
  VantaSnapshot,
  WifiDropState,
} from '../shared/types';

function subscribe<T>(channel: string, callback: (payload: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, data: T) => callback(data);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const api = {
  getSnapshot: (): Promise<VantaSnapshot> => ipcRenderer.invoke('vanta:snapshot'),
  setMouseIgnore: (ignore: boolean): void => ipcRenderer.send('vanta:mouse-ignore', { ignore }),
  getPathForFile: (file: File): string => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return '';
    }
  },

  mediaControl: (action: 'playPause' | 'next' | 'prev'): Promise<MediaInfo> =>
    ipcRenderer.invoke('media:control', action),

  audioRefresh: (): Promise<AudioState> => ipcRenderer.invoke('audio:refresh'),
  setMasterVolume: (volume: number): Promise<AudioState> =>
    ipcRenderer.invoke('audio:set-master', { volume }),
  toggleMasterMute: (): Promise<AudioState> => ipcRenderer.invoke('audio:toggle-master-mute'),
  toggleMicMute: (): Promise<AudioState> => ipcRenderer.invoke('audio:toggle-mic-mute'),
  setAppVolume: (pid: number, volume: number): Promise<AudioState> =>
    ipcRenderer.invoke('audio:set-app-volume', { pid, volume }),
  setAppMute: (pid: number, muted: boolean): Promise<AudioState> =>
    ipcRenderer.invoke('audio:set-app-mute', { pid, muted }),

  rescueRefresh: (): Promise<RescueSnapshot> => ipcRenderer.invoke('rescue:refresh'),
  killProcess: (pid: number): Promise<RescueActionResult> =>
    ipcRenderer.invoke('rescue:kill', { pid }),
  trimMemory: (): Promise<RescueActionResult> => ipcRenderer.invoke('rescue:trim'),

  copyText: (text: string): Promise<boolean> => ipcRenderer.invoke('clipboard:copy', { text }),
  pinClipboard: (id: string): Promise<ClipboardEntry[]> =>
    ipcRenderer.invoke('clipboard:pin', { id }),
  removeClipboard: (id: string): Promise<ClipboardEntry[]> =>
    ipcRenderer.invoke('clipboard:remove', { id }),
  clearClipboard: (): Promise<ClipboardEntry[]> => ipcRenderer.invoke('clipboard:clear'),

  openUrl: (url: string): Promise<boolean> => ipcRenderer.invoke('shell:open-url', { url }),
  revealPath: (filePath: string): Promise<boolean> =>
    ipcRenderer.invoke('shell:reveal', { path: filePath }),
  openPath: (filePath: string): Promise<boolean> =>
    ipcRenderer.invoke('shell:open-path', { path: filePath }),
  generateQr: (text: string): Promise<string | null> => ipcRenderer.invoke('qr:generate', { text }),

  pickFiles: (options?: { filters?: FilePickFilter[]; multiple?: boolean }): Promise<string[]> =>
    ipcRenderer.invoke('files:pick', options),
  runFileMagic: (paths: string[], action: FileActionType): Promise<FileMagicResult> =>
    ipcRenderer.invoke('files:magic', { paths, action }),
  previewFile: (
    filePath: string,
  ): Promise<{ name: string; size: number; category: string; dataUrl: string | null } | null> =>
    ipcRenderer.invoke('files:preview', { path: filePath }),

  wifiStart: (
    mode: 'send' | 'receive' | 'duplex' = 'duplex',
    paths?: string[],
    ttlMinutes?: number,
  ): Promise<WifiDropState> => ipcRenderer.invoke('wifi:start', { mode, paths, ttlMinutes }),
  wifiSendFiles: (paths: string[]): Promise<WifiDropState> =>
    ipcRenderer.invoke('wifi:send-files', { paths }),
  wifiSendText: (text: string): Promise<WifiDropState> =>
    ipcRenderer.invoke('wifi:send-text', { text }),
  wifiStop: (): Promise<WifiDropState> => ipcRenderer.invoke('wifi:stop'),
  openDropWindow: (): Promise<boolean> => ipcRenderer.invoke('drop:open-window'),

  launchCapture: (mode: 'ocr' | 'record-gif' | 'record-mp4'): Promise<boolean> =>
    ipcRenderer.invoke('capture:launch', { mode }),
  stopRecord: (): Promise<RecorderState> => ipcRenderer.invoke('capture:stop-record'),
  translateText: (text: string, targetLang: 'hi' | 'en'): Promise<TranslateResult> =>
    ipcRenderer.invoke('capture:translate', { text, targetLang }),

  refreshTools: (): Promise<ToolAvailability> => ipcRenderer.invoke('tools:refresh'),
  updateSettings: (partial: Partial<AppSettings>): Promise<AppSettings> =>
    ipcRenderer.invoke('settings:update', partial),
  quit: (): void => ipcRenderer.send('app:quit'),

  onMediaUpdate: (cb: (info: MediaInfo) => void) => subscribe('media:update', cb),
  onPrivacyUpdate: (cb: (status: PrivacyStatus) => void) => subscribe('privacy:update', cb),
  onAudioUpdate: (cb: (state: AudioState) => void) => subscribe('audio:update', cb),
  onRescueUpdate: (cb: (snapshot: RescueSnapshot) => void) => subscribe('rescue:update', cb),
  onClipboardUpdate: (cb: (entries: ClipboardEntry[]) => void) => subscribe('clipboard:update', cb),
  onWifiUpdate: (cb: (state: WifiDropState) => void) => subscribe('wifi:update', cb),
  onRecorderUpdate: (cb: (state: RecorderState) => void) => subscribe('recorder:update', cb),
  onOcrResult: (cb: (result: OcrResult) => void) => subscribe('ocr:result', cb),
  onOcrProcessing: (cb: (busy: boolean) => void) => subscribe('ocr:processing', cb),
  onSettingsUpdate: (cb: (settings: AppSettings) => void) => subscribe('settings:update', cb),
  onToggleExpand: (cb: () => void) => subscribe('capsule:toggle-expand', () => cb()),
  onNavigate: (cb: (tab: CapsuleTab) => void) => subscribe('capsule:navigate', cb),
};

contextBridge.exposeInMainWorld('vanta', api);

export type VantaApi = typeof api;
