import type { VantaDropApi } from '../preload/drop';
import type { VantaApi } from '../preload/index';
import type { VantaOverlayApi } from '../preload/overlay';

declare global {
  interface Window {
    vanta: VantaApi;
    vantaOverlay: VantaOverlayApi;
    vantaDrop: VantaDropApi;
  }
}

export {};
