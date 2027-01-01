import { MEDIA_POLL_MS } from '../../shared/constants';
import type { MediaInfo } from '../../shared/types';
import { runPowerShellScript } from './ps-runner';

const EMPTY_MEDIA: MediaInfo = {
  available: false,
  title: '',
  artist: '',
  status: 'unknown',
  thumbnailDataUrl: null,
  appId: '',
};

export class MediaService {
  private current: MediaInfo = { ...EMPTY_MEDIA };
  private timer: NodeJS.Timeout | null = null;
  private busy = false;
  private onChange: (info: MediaInfo) => void;

  constructor(onChange: (info: MediaInfo) => void) {
    this.onChange = onChange;
  }

  public start(): void {
    if (this.timer) return;
    void this.poll();
    this.timer = setInterval(() => void this.poll(), MEDIA_POLL_MS);
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public getCurrent(): MediaInfo {
    return this.current;
  }

  public async control(action: 'playPause' | 'next' | 'prev'): Promise<MediaInfo> {
    const result = await runPowerShellScript<MediaInfo>('media-watcher.ps1', ['-Action', action]);
    if (result) {
      // Preserve last thumbnail if control response skipped artwork
      this.current = {
        ...result,
        thumbnailDataUrl:
          result.title === this.current.title
            ? (result.thumbnailDataUrl ?? this.current.thumbnailDataUrl)
            : result.thumbnailDataUrl,
      };
      this.onChange(this.current);
    }
    return this.current;
  }

  private async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const result = await runPowerShellScript<MediaInfo>(
        'media-watcher.ps1',
        ['-Action', 'status'],
        7000,
      );
      if (result) {
        const changed =
          result.available !== this.current.available ||
          result.title !== this.current.title ||
          result.artist !== this.current.artist ||
          result.status !== this.current.status ||
          result.thumbnailDataUrl !== this.current.thumbnailDataUrl;
        this.current = result;
        if (changed) {
          this.onChange(this.current);
        }
      }
    } finally {
      this.busy = false;
    }
  }
}
