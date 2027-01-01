import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { WifiDropState } from '../shared/types';

function subscribe<T>(channel: string, callback: (payload: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, data: T) => callback(data);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const dropApi = {
  getState: (): Promise<WifiDropState> => ipcRenderer.invoke('drop:get-state'),
  getPathForFile: (file: File): string => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return '';
    }
  },
  pickFiles: (): Promise<string[]> => ipcRenderer.invoke('files:pick'),
  sendFiles: (paths: string[]): Promise<WifiDropState> =>
    ipcRenderer.invoke('wifi:send-files', { paths }),
  sendText: (text: string): Promise<WifiDropState> =>
    ipcRenderer.invoke('wifi:send-text', { text }),
  copyText: (text: string): Promise<boolean> => ipcRenderer.invoke('clipboard:copy', { text }),
  openPath: (filePath: string): Promise<boolean> =>
    ipcRenderer.invoke('shell:open-path', { path: filePath }),
  revealPath: (filePath: string): Promise<boolean> =>
    ipcRenderer.invoke('shell:reveal', { path: filePath }),
  setMinimized: (minimized: boolean): Promise<boolean> =>
    ipcRenderer.invoke('drop:minimize', { minimized }),
  getPosition: (): Promise<[number, number]> => ipcRenderer.invoke('drop:get-position'),
  setPosition: (x: number, y: number): void => ipcRenderer.send('drop:set-position', { x, y }),
  stopAndClose: (): Promise<void> => ipcRenderer.invoke('drop:close'),
  onWifiUpdate: (cb: (state: WifiDropState) => void) => subscribe('wifi:update', cb),
  onMinimizeState: (cb: (minimized: boolean) => void) => subscribe('drop:minimized', cb),
};

contextBridge.exposeInMainWorld('vantaDrop', dropApi);

export type VantaDropApi = typeof dropApi;
