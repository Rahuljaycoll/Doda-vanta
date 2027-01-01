import { PRIVACY_POLL_MS } from '../../shared/constants';
import type { PrivacyStatus } from '../../shared/types';
import { runPowerShellScript } from './ps-runner';

const EMPTY_PRIVACY: PrivacyStatus = {
  micActive: false,
  camActive: false,
  micApps: [],
  camApps: [],
};

export class PrivacyService {
  private current: PrivacyStatus = { ...EMPTY_PRIVACY };
  private timer: NodeJS.Timeout | null = null;
  private busy = false;
  private onChange: (status: PrivacyStatus) => void;

  constructor(onChange: (status: PrivacyStatus) => void) {
    this.onChange = onChange;
  }

  public start(): void {
    if (this.timer) return;
    void this.poll();
    this.timer = setInterval(() => void this.poll(), PRIVACY_POLL_MS);
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public getCurrent(): PrivacyStatus {
    return this.current;
  }

  private async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const result = await runPowerShellScript<PrivacyStatus>('privacy-watcher.ps1', [], 5000);
      if (result) {
        const normalized: PrivacyStatus = {
          micActive: Boolean(result.micActive),
          camActive: Boolean(result.camActive),
          micApps: Array.isArray(result.micApps) ? result.micApps : [],
          camApps: Array.isArray(result.camApps) ? result.camApps : [],
        };
        const changed = JSON.stringify(normalized) !== JSON.stringify(this.current);
        this.current = normalized;
        if (changed) {
          this.onChange(this.current);
        }
      }
    } finally {
      this.busy = false;
    }
  }
}
