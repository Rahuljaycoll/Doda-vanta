import { contextBridge, ipcRenderer } from 'electron';
import type { RegionRect } from '../shared/types';

export interface OverlayInitData {
  mode: 'ocr' | 'record-gif' | 'record-mp4';
  label: string;
  displayBounds: { x: number; y: number; width: number; height: number };
  scaleFactor: number;
}

const overlayApi = {
  onInit: (cb: (data: OverlayInitData) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, data: OverlayInitData) => cb(data);
    ipcRenderer.on('overlay:init', listener);
    return () => ipcRenderer.removeListener('overlay:init', listener);
  },
  submitSelection: (rect: RegionRect): void => {
    ipcRenderer.send('overlay:selected', rect);
  },
  cancel: (): void => {
    ipcRenderer.send('overlay:cancel');
  },
};

contextBridge.exposeInMainWorld('vantaOverlay', overlayApi);

export type VantaOverlayApi = typeof overlayApi;
